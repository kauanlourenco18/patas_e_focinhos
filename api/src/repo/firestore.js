// Repositório do Firestore (firebase-admin). Reservas e remarcações usam
// transação: cada horário-base vira um documento em `slots/{data}_{hora}`,
// e a transação falha se algum deles já existir. Assim dois tutores nunca
// ficam com o mesmo horário, mesmo agendando no mesmo segundo.

import { initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { readFileSync } from 'node:fs';
import { CONFIG_PADRAO } from '../../../shared/constantes.js';
import { slotsDoAtendimento } from '../../../shared/horarios.js';
import { HorarioOcupado } from './erros.js';

function credencial() {
  const caminho = process.env.FIREBASE_SERVICE_ACCOUNT_FILE;
  if (caminho) return cert(JSON.parse(readFileSync(caminho, 'utf8')));
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
  return applicationDefault();
}

const comId = (snap) => (snap.exists ? { id: snap.id, ...snap.data() } : null);
const lista = (q) => q.docs.map((d) => ({ id: d.id, ...d.data() }));

export function criarRepoFirestore() {
  initializeApp({ credential: credencial() });
  const db = getFirestore();
  const agora = () => new Date().toISOString();

  return {
    async getConfig() {
      const snap = await db.doc('config/clinica').get();
      return { ...CONFIG_PADRAO, ...(snap.exists ? snap.data() : {}) };
    },

    async getConversa(telefone) {
      return comId(await db.doc(`conversas/${telefone}`).get());
    },
    async salvarConversa(telefone, dados) {
      await db.doc(`conversas/${telefone}`).set({ atualizadoEm: agora(), ...dados, telefone });
    },

    async tutorPorTelefone(telefone) {
      const q = await db.collection('tutores').where('telefone', '==', telefone).limit(1).get();
      return q.empty ? null : lista(q)[0];
    },
    async getTutor(id) {
      return comId(await db.doc(`tutores/${id}`).get());
    },
    async criarTutor(dados) {
      const ref = await db.collection('tutores').add({ ...dados, criadoEm: agora() });
      return { id: ref.id, ...dados };
    },

    async petsDoTutor(tutorId) {
      const q = await db.collection('pets').where('tutorId', '==', tutorId).get();
      return lista(q).filter((p) => p.ativo !== false);
    },
    async getPet(id) {
      return comId(await db.doc(`pets/${id}`).get());
    },
    async criarPet(dados) {
      const p = { ativo: true, ...dados, criadoEm: agora() };
      const ref = await db.collection('pets').add(p);
      return { id: ref.id, ...p };
    },

    async agendamentosEntre(de, ate) {
      const q = await db.collection('agendamentos').where('data', '>=', de).where('data', '<=', ate).get();
      return lista(q);
    },
    async agendamentosDoTutor(tutorId, aPartirDe) {
      const q = await db
        .collection('agendamentos')
        .where('tutorId', '==', tutorId)
        .where('data', '>=', aPartirDe)
        .orderBy('data')
        .get();
      return lista(q).sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
    },
    async getAgendamento(id) {
      return comId(await db.doc(`agendamentos/${id}`).get());
    },
    async atualizarAgendamento(id, dados) {
      await db.doc(`agendamentos/${id}`).update({ ...dados, atualizadoEm: agora() });
    },
    async agendamentoPorToken(token) {
      const q = await db.collection('agendamentos').where('tokenPublico', '==', token).limit(1).get();
      return q.empty ? null : lista(q)[0];
    },
    async resumosPendentes() {
      const q = await db
        .collection('agendamentos')
        .where('status', '==', 'concluido')
        .where('resumoEnviado', '==', false)
        .get();
      return lista(q).filter((a) => a.resumo);
    },

    async bloqueiosEntre(de, ate) {
      const q = await db.collection('bloqueios').where('dataInicio', '<=', ate).get();
      return lista(q).filter((b) => (b.dataFim || b.dataInicio) >= de);
    },

    async reservar(dados, intervaloMin) {
      const chaves = slotsDoAtendimento(dados.hora, dados.duracaoMin, intervaloMin).map((h) => `${dados.data}_${h}`);
      const ref = db.collection('agendamentos').doc();
      await db.runTransaction(async (tx) => {
        const snaps = await Promise.all(chaves.map((k) => tx.get(db.doc(`slots/${k}`))));
        if (snaps.some((s) => s.exists)) throw new HorarioOcupado();
        chaves.forEach((k) => tx.set(db.doc(`slots/${k}`), { agendamentoId: ref.id }));
        tx.set(ref, { ...dados, slots: chaves, criadoEm: agora(), atualizadoEm: agora() });
      });
      return { id: ref.id, ...dados, slots: chaves };
    },

    async remarcar(id, data, hora, intervaloMin) {
      const ref = db.doc(`agendamentos/${id}`);
      let resultado;
      await db.runTransaction(async (tx) => {
        const atual = await tx.get(ref);
        const a = atual.data();
        const novas = slotsDoAtendimento(hora, a.duracaoMin, intervaloMin).map((h) => `${data}_${h}`);
        const snaps = await Promise.all(novas.map((k) => tx.get(db.doc(`slots/${k}`))));
        if (snaps.some((s) => s.exists && s.data().agendamentoId !== id)) throw new HorarioOcupado();
        (a.slots || []).filter((k) => !novas.includes(k)).forEach((k) => tx.delete(db.doc(`slots/${k}`)));
        novas.forEach((k) => tx.set(db.doc(`slots/${k}`), { agendamentoId: id }));
        const mudancas = { data, hora, slots: novas, status: 'agendado', lembretesEnviados: {}, atualizadoEm: agora() };
        tx.update(ref, mudancas);
        resultado = { id, ...a, ...mudancas };
      });
      return resultado;
    },

    async cancelar(id, motivo = '') {
      const ref = db.doc(`agendamentos/${id}`);
      await db.runTransaction(async (tx) => {
        const a = (await tx.get(ref)).data();
        if (!a) return;
        (a.slots || []).forEach((k) => tx.delete(db.doc(`slots/${k}`)));
        tx.update(ref, { status: 'cancelado', slots: [], motivoCancelamento: motivo, atualizadoEm: agora() });
      });
    },

    async criarSolicitacao(dados) {
      const s = { status: 'aberta', ...dados, criadoEm: agora() };
      const ref = await db.collection('solicitacoes').add(s);
      return { id: ref.id, ...s };
    },

    _FieldValue: FieldValue,
  };
}
