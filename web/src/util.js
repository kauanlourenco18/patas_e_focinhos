import { formataData } from '@shared/horarios.js';

export const emojiEspecie = (e) => ({ Cão: '🐶', Gato: '🐱' })[e] || '🐾';

export const iniciais = (nome = '') =>
  nome
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

// Link para abrir conversa no WhatsApp com o tutor.
export const linkWhatsApp = (telefone, texto = '') =>
  `https://wa.me/${String(telefone || '').replace(/\D/g, '')}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`;

export const formataTelefone = (t = '') => {
  const d = String(t).replace(/\D/g, '');
  const local = d.startsWith('55') ? d.slice(2) : d;
  if (local.length === 11) return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  if (local.length === 10) return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  return t;
};

// Normaliza para o formato do WhatsApp (55 + DDD + número).
export const normalizaTelefone = (t = '') => {
  const d = String(t).replace(/\D/g, '');
  if (!d) return '';
  return d.startsWith('55') && d.length >= 12 ? d : `55${d}`;
};

export const dataLonga = (data) => {
  const [a, m, d] = data.split('-').map(Number);
  return new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
};

export const dataCurta = (data) => (data ? formataData(data, { comDiaSemana: false }) : '—');

export const idade = (nascimento) => {
  if (!nascimento) return '—';
  const n = new Date(`${nascimento}T12:00:00`);
  const hoje = new Date();
  let meses = (hoje.getFullYear() - n.getFullYear()) * 12 + hoje.getMonth() - n.getMonth();
  if (hoje.getDate() < n.getDate()) meses -= 1;
  if (meses < 12) return `${Math.max(meses, 0)} ${meses === 1 ? 'mês' : 'meses'}`;
  const anos = Math.floor(meses / 12);
  return `${anos} ${anos === 1 ? 'ano' : 'anos'}`;
};

export const gerarToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

export const ordenaAgendamentos = (lista) => [...lista].sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
