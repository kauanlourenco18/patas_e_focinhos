// Cálculo de horários livres. Funções puras, sem Firebase, usadas
// pela api (chatbot) e pelo painel (encaixe manual).
//
// Datas são strings 'AAAA-MM-DD' e horas 'HH:MM', sempre no fuso da clínica.
// Isso evita os problemas clássicos de fuso com objetos Date.

import { FUSO, STATUS_ATIVOS } from './constantes.js';

export const paraMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const paraHora = (min) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

// Data e hora "agora" no fuso da clínica.
export function agoraNoFuso(fuso = FUSO, base = new Date()) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: fuso,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(base);
  const p = Object.fromEntries(partes.map((x) => [x.type, x.value]));
  return { data: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}

// Soma dias a uma data 'AAAA-MM-DD' (meio-dia UTC evita erro de horário de verão).
export function somaDias(data, dias) {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function diaDaSemana(data) {
  return new Date(`${data}T12:00:00Z`).getUTCDay();
}

export function diferencaDias(de, ate) {
  return Math.round((new Date(`${ate}T12:00:00Z`) - new Date(`${de}T12:00:00Z`)) / 86400000);
}

// Segunda-feira da semana de uma data.
export function inicioDaSemana(data) {
  const dia = diaDaSemana(data);
  return somaDias(data, dia === 0 ? -6 : 1 - dia);
}

export function formataData(data, { comDiaSemana = true } = {}) {
  const [a, m, d] = data.split('-');
  const nomes = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const base = `${d}/${m}`;
  return comDiaSemana ? `${nomes[diaDaSemana(data)]} ${base}` : `${base}/${a}`;
}

// Todos os horários-base (grade) que um atendimento ocupa.
export function slotsDoAtendimento(hora, duracaoMin, intervaloMin) {
  const inicio = paraMin(hora);
  const slots = [];
  for (let t = inicio; t < inicio + duracaoMin; t += intervaloMin) slots.push(paraHora(t));
  return slots;
}

// Horas ocupadas num dia, a partir da lista de agendamentos.
export function horasOcupadas(agendamentos, data, intervaloMin) {
  const ocupadas = new Set();
  for (const a of agendamentos) {
    if (a.data !== data || !STATUS_ATIVOS.includes(a.status)) continue;
    for (const s of slotsDoAtendimento(a.hora, a.duracaoMin || intervaloMin, intervaloMin)) ocupadas.add(s);
  }
  return ocupadas;
}

// O bloqueio cobre este horário nesta data?
export function bloqueado(bloqueios, data, hora, intervaloMin) {
  const ini = paraMin(hora);
  const fim = ini + intervaloMin;
  return bloqueios.some((b) => {
    if (data < b.dataInicio || data > (b.dataFim || b.dataInicio)) return false;
    let bIni = 0;
    let bFim = 24 * 60;
    if (b.periodo === 'manha') bFim = 12 * 60;
    else if (b.periodo === 'tarde') bIni = 12 * 60;
    else if (b.periodo === 'horario') {
      bIni = paraMin(b.horaInicio);
      bFim = paraMin(b.horaFim);
    }
    return ini < bFim && fim > bIni;
  });
}

/**
 * Horários livres de um dia para um serviço.
 * @param {object} p
 * @param {object} p.config      config/clinica
 * @param {string} p.data        'AAAA-MM-DD'
 * @param {number} p.duracaoMin  duração do serviço
 * @param {Array}  p.agendamentos agendamentos (pode conter outros dias)
 * @param {Array}  p.bloqueios
 * @param {{data:string,hora:string}} [p.agora] momento atual no fuso
 * @param {boolean} [p.ignorarAntecedencia] usado no encaixe pelo painel
 */
export function horariosLivres({ config, data, duracaoMin, agendamentos = [], bloqueios = [], agora, ignorarAntecedencia = false }) {
  const intervalo = config.intervaloMin || 30;
  const faixas = config.funcionamento?.[diaDaSemana(data)] || [];
  const ocupadas = horasOcupadas(agendamentos, data, intervalo);
  agora = agora || agoraNoFuso();

  let minimo = -1;
  if (data < agora.data) return [];
  if (data === agora.data) {
    minimo = paraMin(agora.hora) + (ignorarAntecedencia ? 0 : (config.antecedenciaMinHoras || 0) * 60);
  }

  const livres = [];
  for (const [ini, fim] of faixas) {
    const fimMin = paraMin(fim);
    for (let t = paraMin(ini); t + duracaoMin <= fimMin; t += intervalo) {
      if (t < minimo) continue;
      const hora = paraHora(t);
      const precisa = slotsDoAtendimento(hora, duracaoMin, intervalo);
      const ok = precisa.every((s) => !ocupadas.has(s) && !bloqueado(bloqueios, data, s, intervalo));
      if (ok) livres.push(hora);
    }
  }
  return livres;
}

// Próximos dias que têm pelo menos um horário livre.
export function diasComHorario({ config, duracaoMin, agendamentos = [], bloqueios = [], agora, limite = 9 }) {
  agora = agora || agoraNoFuso();
  const dias = [];
  for (let i = 0; i <= (config.diasAgendaveis || 21) && dias.length < limite; i++) {
    const data = somaDias(agora.data, i);
    const livres = horariosLivres({ config, data, duracaoMin, agendamentos, bloqueios, agora });
    if (livres.length) dias.push({ data, livres: livres.length });
  }
  return dias;
}
