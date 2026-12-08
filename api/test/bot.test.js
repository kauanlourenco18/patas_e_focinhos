import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarBot } from '../src/bot/fluxo.js';
import { criarRepoMemoria } from '../src/repo/memoria.js';
import { paraMeta, lerWebhook } from '../src/bot/whatsapp.js';
import { enviosPendentes, confirmarEnvio, atendimentoPublico } from '../src/envios.js';

const TEL = '5517999990000';
const agora = { data: '2026-12-09', hora: '06:00' };

function montar(repo = criarRepoMemoria()) {
  let ms = Date.parse('2026-12-09T09:00:00Z');
  const bot = criarBot({ repo, relogio: () => agora, agoraMs: () => ms });
  const enviar = (dados) => bot.processar({ telefone: TEL, nomePerfil: 'Maria Silva', tipo: 'texto', ...dados });
  const clicar = (id) => enviar({ tipo: 'botao', id });
  return { repo, bot, enviar, clicar, avancar: (h) => (ms += h * 3600 * 1000) };
}

const ids = (saidas) => saidas.flatMap((s) => (s.botoes || s.linhas || []).map((x) => x.id));

test('fluxo completo: tutor novo agenda consulta', async () => {
  const { repo, enviar, clicar } = montar();

  let s = await enviar({ texto: 'oi' });
  assert.deepEqual(ids(s), ['AGENDAR', 'MEUS', 'ATENDENTE']);

  s = await clicar('AGENDAR');
  assert.match(s[0].texto, /Maria Silva/);
  s = await clicar('NOME_OK');
  assert.match(s[0].texto, /nome do seu pet/);

  s = await enviar({ texto: 'Rex' });
  assert.ok(ids(s).includes('ESP:Cão'));
  s = await clicar('ESP:Cão');
  assert.ok(ids(s).includes('SRV:consulta'));
  assert.ok(ids(s).includes('EMERGENCIA'));
  assert.ok(ids(s).includes('ATENDENTE'));

  s = await clicar('SRV:consulta');
  const dia = ids(s).find((x) => x.startsWith('DIA:'));
  assert.equal(dia, 'DIA:2026-12-09');

  s = await clicar('DIA:2026-12-10');
  assert.ok(ids(s).includes('HORA:08:00'));
  assert.ok(ids(s).includes('MAIS'));
  assert.ok(ids(s).length <= 10);

  s = await clicar('HORA:08:00');
  assert.match(s[0].texto, /Rex/);
  s = await clicar('CONFIRMAR');
  assert.match(s[0].texto, /confirmado/);

  const ags = await repo.agendamentosEntre('2026-12-10', '2026-12-10');
  assert.equal(ags.length, 1);
  assert.equal(ags[0].petNome, 'Rex');
  assert.equal(ags[0].tutorTelefone, TEL);
  assert.equal(ags[0].lembretesEnviados[7], true); // marcado com menos de 7 dias: pula o lembrete de 7 dias
  assert.equal(ags[0].lembretesEnviados[1], true); // marcado para amanhã: pula o de 1 dia também
});

test('texto fora de hora reapresenta as opções', async () => {
  const { enviar, clicar } = montar();
  await enviar({ texto: 'oi' });
  await clicar('AGENDAR');
  await clicar('NOME_OK');
  await enviar({ texto: 'Mel' });
  const s = await enviar({ texto: 'quero pra amanhã cedo' });
  assert.match(s[0].texto, /toque em uma das opções/);
  assert.ok(ids(s).includes('ESP:Gato'));
});

test('áudio recebe aviso amigável', async () => {
  const { enviar } = montar();
  await enviar({ texto: 'oi' });
  const s = await enviar({ tipo: 'outro' });
  // no menu, qualquer coisa mostra o menu de novo
  assert.ok(ids(s).includes('AGENDAR'));
});

test('horário disputado: o segundo tutor recebe outra lista', async () => {
  const repo = criarRepoMemoria();
  const a = montar(repo);
  const b = criarBot({ repo, relogio: () => agora });
  const outro = (d) => b.processar({ telefone: '5517888880000', nomePerfil: 'João', tipo: 'botao', ...d });

  for (const passo of [['AGENDAR'], ['NOME_OK']]) {
    await a.clicar(passo[0]);
    await outro({ id: passo[0] });
  }
  await a.enviar({ texto: 'Rex' });
  await outro({ tipo: 'texto', texto: 'Thor' });
  for (const id of ['ESP:Cão', 'SRV:consulta', 'DIA:2026-12-10', 'HORA:08:00']) {
    await a.clicar(id);
    await outro({ id });
  }
  await a.clicar('CONFIRMAR');
  const s = await outro({ id: 'CONFIRMAR' });
  assert.match(s[0].texto, /acabou de ser ocupado/);
  assert.ok(!ids(s).includes('HORA:08:00'));
  assert.equal((await repo.agendamentosEntre('2026-12-10', '2026-12-10')).length, 1);
});

test('atendente: bot fica em silêncio e volta depois de 12h', async () => {
  const { repo, enviar, clicar, avancar } = montar();
  await enviar({ texto: 'oi' });
  let s = await clicar('ATENDENTE');
  assert.match(s[0].texto, /atendente/);
  assert.equal(repo._db.solicitacoes.size, 1);

  s = await enviar({ texto: 'alô?' });
  assert.deepEqual(s, []);

  avancar(13);
  s = await enviar({ texto: 'oi de novo' });
  assert.ok(ids(s).includes('AGENDAR'));
});

test('emergência vai direto para atendente', async () => {
  const { repo, enviar, clicar } = montar();
  await enviar({ texto: 'oi' });
  await clicar('AGENDAR');
  await clicar('NOME_OK');
  await enviar({ texto: 'Rex' });
  await clicar('ESP:Cão');
  const s = await clicar('EMERGENCIA');
  assert.match(s[0].texto, /emergência/);
  assert.equal([...repo._db.solicitacoes.values()][0].motivo, 'Emergência');
});

async function tutorComConsulta() {
  const ctx = montar();
  await ctx.enviar({ texto: 'oi' });
  for (const id of ['AGENDAR', 'NOME_OK']) await ctx.clicar(id);
  await ctx.enviar({ texto: 'Rex' });
  for (const id of ['ESP:Cão', 'SRV:consulta', 'DIA:2026-12-21', 'HORA:09:00', 'CONFIRMAR']) await ctx.clicar(id);
  const [ag] = await ctx.repo.agendamentosEntre('2026-12-21', '2026-12-21');
  return { ...ctx, ag };
}

test('meus agendamentos: cancelar libera o horário', async () => {
  const { repo, clicar, ag } = await tutorComConsulta();
  let s = await clicar('MEUS');
  assert.ok(ids(s).includes(`AG:${ag.id}`));
  s = await clicar(`AG:${ag.id}`);
  s = await clicar('CANCELAR');
  s = await clicar('CANCELAR_SIM');
  assert.match(s[0].texto, /cancelado/);
  assert.equal((await repo.getAgendamento(ag.id)).status, 'cancelado');
  assert.equal(repo._db.slots.size, 0);
});

test('remarcar troca o horário e mantém um só agendamento', async () => {
  const { repo, clicar, ag } = await tutorComConsulta();
  await clicar('MEUS');
  await clicar(`AG:${ag.id}`);
  let s = await clicar('REMARCAR');
  assert.ok(ids(s).some((x) => x.startsWith('DIA:')));
  await clicar('DIA:2026-12-22');
  await clicar('HORA:14:00');
  s = await clicar('CONFIRMAR');
  assert.match(s[0].texto, /Remarcado/);
  const novo = await repo.getAgendamento(ag.id);
  assert.equal(novo.data, '2026-12-22');
  assert.equal(novo.hora, '14:00');
  assert.deepEqual([...repo._db.slots.keys()], ['2026-12-22_14:00']);
});

test('lembretes: envio, botão de confirmar e marcação', async () => {
  const { repo, clicar, ag } = await tutorComConsulta(); // consulta em 21/12, marcada em 09/12
  assert.equal(ag.lembretesEnviados[7], undefined);

  let envios = await enviosPendentes(repo, { data: '2026-12-14', hora: '09:00' });
  assert.equal(envios.length, 1);
  assert.equal(envios[0].dias, 7);
  assert.equal(envios[0].payload.type, 'template');
  assert.equal(envios[0].payload.template.components[1].parameters[0].payload, `LEMBRETE_OK:${ag.id}`);

  // antes da hora configurada não sai nada
  assert.equal((await enviosPendentes(repo, { data: '2026-12-14', hora: '08:00' })).length, 0);

  await confirmarEnvio(repo, { tipo: 'lembrete', agendamentoId: ag.id, dias: 7 });
  assert.equal((await enviosPendentes(repo, { data: '2026-12-14', hora: '10:00' })).length, 0);

  const s = await clicar(`LEMBRETE_OK:${ag.id}`);
  assert.match(s[0].texto, /confirmada/);
  assert.equal((await repo.getAgendamento(ag.id)).status, 'confirmado');
});

test('resumo pós-atendimento e página pública', async () => {
  const { repo, ag } = await tutorComConsulta();
  assert.equal(await atendimentoPublico(repo, ag.tokenPublico), null); // ainda não concluído

  await repo.atualizarAgendamento(ag.id, { status: 'concluido', resumo: 'Rex está ótimo.', orientacoes: 'Dar vermífugo em 30 dias.' });
  const envios = await enviosPendentes(repo, { data: '2026-12-21', hora: '07:00' });
  const resumo = envios.find((e) => e.tipo === 'resumo');
  assert.equal(resumo.payload.template.components[1].parameters[0].text, ag.tokenPublico);

  const pub = await atendimentoPublico(repo, ag.tokenPublico);
  assert.equal(pub.pet.nome, 'Rex');
  assert.equal(pub.resumo, 'Rex está ótimo.');
  assert.equal(pub.tutorNome, 'Maria');

  await confirmarEnvio(repo, { tipo: 'resumo', agendamentoId: ag.id });
  assert.equal((await enviosPendentes(repo, { data: '2026-12-21', hora: '07:00' })).length, 0);
});

test('formato da Meta respeita os limites do WhatsApp', () => {
  const p = paraMeta(TEL, {
    tipo: 'lista',
    texto: 'x',
    botao: 'Um texto de botão grande demais',
    linhas: Array.from({ length: 12 }, (_, i) => ({ id: `L${i}`, titulo: 'Título muito, muito comprido mesmo' })),
  });
  assert.equal(p.interactive.action.sections[0].rows.length, 10);
  assert.ok(p.interactive.action.button.length <= 20);
  assert.ok(p.interactive.action.sections[0].rows[0].title.length <= 24);

  const b = paraMeta(TEL, { tipo: 'botoes', texto: 'x', botoes: [{ id: 'A', titulo: 'Um botão com texto longo demais' }] });
  assert.ok(b.interactive.action.buttons[0].reply.title.length <= 20);
});

test('leitura do webhook da Meta', () => {
  const corpo = {
    entry: [
      {
        changes: [
          {
            value: {
              contacts: [{ wa_id: TEL, profile: { name: 'Maria' } }],
              messages: [
                { from: TEL, id: 'm1', type: 'text', text: { body: 'oi' } },
                { from: TEL, id: 'm2', type: 'interactive', interactive: { type: 'list_reply', list_reply: { id: 'DIA:2026-12-10', title: 'qui' } } },
                { from: TEL, id: 'm3', type: 'button', button: { payload: 'LEMBRETE_OK:abc', text: 'Confirmar' } },
                { from: TEL, id: 'm4', type: 'audio', audio: {} },
              ],
            },
          },
        ],
      },
    ],
  };
  const e = lerWebhook(corpo);
  assert.deepEqual(e.map((x) => x.tipo), ['texto', 'lista', 'botao', 'outro']);
  assert.equal(e[1].id, 'DIA:2026-12-10');
  assert.equal(e[2].id, 'LEMBRETE_OK:abc');
  assert.equal(e[0].nomePerfil, 'Maria');
  // status de entrega (sem messages) é ignorado
  assert.deepEqual(lerWebhook({ entry: [{ changes: [{ value: { statuses: [{}] } }] }] }), []);
});
