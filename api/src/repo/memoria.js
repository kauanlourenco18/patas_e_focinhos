// Repositório em memória: usado nos testes e no simulador de terminal.
// Tem exatamente a mesma interface do repositório do Firestore.

import { randomUUID } from 'node:crypto';
import { CONFIG_PADRAO } from '../../../shared/constantes.js';
import { slotsDoAtendimento } from '../../../shared/horarios.js';
import { HorarioOcupado } from './erros.js';

const clone = (x) => (x === undefined ? undefined : structuredClone(x));

export function criarRepoMemoria(inicial = {}) {
  const db = {
    config: clone(inicial.config || CONFIG_PADRAO),
    conversas: new Map(),
    tutores: new Map(),
    pets: new Map(),
    agendamentos: new Map(),
    bloqueios: new Map(),
    slots: new Map(),
    solicitacoes: new Map(),
  };
  for (const col of ['tutores', 'pets', 'agendamentos', 'bloqueios']) {
    for (const item of inicial[col] || []) db[col].set(item.id, clone(item));
  }
  const agora = () => new Date().toISOString();
  const valores = (col) => [...db[col].values()].map(clone);

  return {
    _db: db,

    async getConfig() {
      return clone(db.config);
    },

    async getConversa(telefone) {
      return clone(db.conversas.get(telefone)) || null;
    },
    async salvarConversa(telefone, dados) {
      db.conversas.set(telefone, { atualizadoEm: agora(), ...clone(dados), telefone });
    },

    async tutorPorTelefone(telefone) {
      return valores('tutores').find((t) => t.telefone === telefone) || null;
    },
    async getTutor(id) {
      return clone(db.tutores.get(id)) || null;
    },
    async criarTutor(dados) {
      const t = { id: randomUUID(), ...dados, criadoEm: agora() };
      db.tutores.set(t.id, t);
      return clone(t);
    },

    async petsDoTutor(tutorId) {
      return valores('pets').filter((p) => p.tutorId === tutorId && p.ativo !== false);
    },
    async getPet(id) {
      return clone(db.pets.get(id)) || null;
    },
    async criarPet(dados) {
      const p = { id: randomUUID(), ativo: true, ...dados, criadoEm: agora() };
      db.pets.set(p.id, p);
      return clone(p);
    },

    async agendamentosEntre(de, ate) {
      return valores('agendamentos').filter((a) => a.data >= de && a.data <= ate);
    },
    async agendamentosDoTutor(tutorId, aPartirDe) {
      return valores('agendamentos')
        .filter((a) => a.tutorId === tutorId && a.data >= aPartirDe)
        .sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
    },
    async getAgendamento(id) {
      return clone(db.agendamentos.get(id)) || null;
    },
    async atualizarAgendamento(id, dados) {
      const a = db.agendamentos.get(id);
      if (!a) return;
      db.agendamentos.set(id, { ...a, ...clone(dados), atualizadoEm: agora() });
    },
    async agendamentoPorToken(token) {
      return valores('agendamentos').find((a) => a.tokenPublico === token) || null;
    },
    async resumosPendentes() {
      return valores('agendamentos').filter((a) => a.status === 'concluido' && a.resumo && !a.resumoEnviado);
    },

    async bloqueiosEntre(de, ate) {
      return valores('bloqueios').filter((b) => b.dataInicio <= ate && (b.dataFim || b.dataInicio) >= de);
    },

    // Reserva atômica: cria um "slot" por horário-base ocupado.
    async reservar(dados, intervaloMin) {
      const chaves = slotsDoAtendimento(dados.hora, dados.duracaoMin, intervaloMin).map((h) => `${dados.data}_${h}`);
      if (chaves.some((k) => db.slots.has(k))) throw new HorarioOcupado();
      const a = { id: randomUUID(), ...clone(dados), slots: chaves, criadoEm: agora(), atualizadoEm: agora() };
      chaves.forEach((k) => db.slots.set(k, a.id));
      db.agendamentos.set(a.id, a);
      return clone(a);
    },
    async remarcar(id, data, hora, intervaloMin) {
      const a = db.agendamentos.get(id);
      const novas = slotsDoAtendimento(hora, a.duracaoMin, intervaloMin).map((h) => `${data}_${h}`);
      if (novas.some((k) => db.slots.has(k) && db.slots.get(k) !== id)) throw new HorarioOcupado();
      (a.slots || []).forEach((k) => db.slots.delete(k));
      novas.forEach((k) => db.slots.set(k, id));
      const lembretesEnviados = {};
      db.agendamentos.set(id, { ...a, data, hora, slots: novas, status: 'agendado', lembretesEnviados, atualizadoEm: agora() });
      return clone(db.agendamentos.get(id));
    },
    async cancelar(id, motivo = '') {
      const a = db.agendamentos.get(id);
      if (!a) return;
      (a.slots || []).forEach((k) => db.slots.delete(k));
      db.agendamentos.set(id, { ...a, status: 'cancelado', slots: [], motivoCancelamento: motivo, atualizadoEm: agora() });
    },

    async criarSolicitacao(dados) {
      const s = { id: randomUUID(), status: 'aberta', ...dados, criadoEm: agora() };
      db.solicitacoes.set(s.id, s);
      return clone(s);
    },
  };
}
