// Mensagens automáticas que o n8n busca de tempos em tempos:
// lembretes (X dias antes) e o resumo pós-atendimento.
// Essas mensagens saem fora da janela de 24h, então sempre usam templates aprovados pela Meta.

import { agoraNoFuso, somaDias, formataData, paraMin } from '../../shared/horarios.js';
import { paraMeta } from './bot/whatsapp.js';

export const TEMPLATES = {
  lembrete: process.env.TEMPLATE_LEMBRETE || 'lembrete_consulta',
  resumo: process.env.TEMPLATE_RESUMO || 'resumo_atendimento',
};

const primeiroNome = (n) => (n || '').trim().split(' ')[0] || 'tudo bem';

export async function enviosPendentes(repo, agora = agoraNoFuso()) {
  const config = await repo.getConfig();
  const envios = [];

  // Lembretes
  const lem = config.lembretes || {};
  if (lem.ativo && paraMin(agora.hora) >= paraMin(lem.hora || '09:00')) {
    for (const dias of lem.diasAntes || []) {
      const alvo = somaDias(agora.data, dias);
      const ags = await repo.agendamentosEntre(alvo, alvo);
      for (const a of ags) {
        if (!['agendado', 'confirmado'].includes(a.status) || a.lembretesEnviados?.[dias] || !a.tutorTelefone) continue;
        envios.push({
          tipo: 'lembrete',
          agendamentoId: a.id,
          dias,
          payload: paraMeta(a.tutorTelefone, {
            tipo: 'template',
            nome: TEMPLATES.lembrete,
            parametros: [primeiroNome(a.tutorNome), a.petNome, a.servicoNome.toLowerCase(), formataData(a.data), a.hora, config.nome],
            botoes: [
              { tipo: 'quick_reply', payload: `LEMBRETE_OK:${a.id}` },
              { tipo: 'quick_reply', payload: `LEMBRETE_GERENCIAR:${a.id}` },
            ],
          }),
        });
      }
    }
  }

  // Resumos pós-atendimento (a doutora concluiu o atendimento no painel)
  for (const a of await repo.resumosPendentes()) {
    if (!a.tutorTelefone || !a.tokenPublico) continue;
    envios.push({
      tipo: 'resumo',
      agendamentoId: a.id,
      payload: paraMeta(a.tutorTelefone, {
        tipo: 'template',
        nome: TEMPLATES.resumo,
        parametros: [primeiroNome(a.tutorNome), a.petNome, config.nome],
        botoes: [{ tipo: 'url', sufixo: a.tokenPublico }],
      }),
    });
  }
  return envios;
}

export async function confirmarEnvio(repo, { tipo, agendamentoId, dias }) {
  const a = await repo.getAgendamento(agendamentoId);
  if (!a) return false;
  if (tipo === 'lembrete') {
    await repo.atualizarAgendamento(agendamentoId, { lembretesEnviados: { ...(a.lembretesEnviados || {}), [dias]: true } });
  } else if (tipo === 'resumo') {
    await repo.atualizarAgendamento(agendamentoId, { resumoEnviado: true, resumoEnviadoEm: new Date().toISOString() });
  } else return false;
  return true;
}

// Dados que a página pública do tutor pode ver (nada de prontuário interno).
export async function atendimentoPublico(repo, token) {
  if (!/^[a-f0-9]{32}$/.test(token || '')) return null;
  const a = await repo.agendamentoPorToken(token);
  if (!a || a.status !== 'concluido') return null;
  const config = await repo.getConfig();
  return {
    clinica: { nome: config.nome, telefone: config.telefone, endereco: config.endereco },
    tutorNome: primeiroNome(a.tutorNome),
    pet: { nome: a.petNome, especie: a.petEspecie },
    servico: a.servicoNome,
    data: a.data,
    hora: a.hora,
    resumo: a.resumo,
    orientacoes: a.orientacoes || '',
    retorno: a.retornoSugerido || '',
    profissional: a.profissionalNome || '',
  };
}
