// Adaptador do MODO DEMO: tudo salvo no localStorage do navegador.
// Mesma interface do adaptador do Firebase (./firebase.js).
import { slotsDoAtendimento } from '@shared/horarios.js';
import { gerarDemo, USUARIOS_DEMO } from './demo-seed.js';

const CHAVE = 'patas-demo-v1';
const CHAVE_SESSAO = 'patas-demo-sessao';

let db = carregar();
const ouvintes = new Set();
const ouvintesAuth = new Set();

function carregar() {
  try {
    const salvo = localStorage.getItem(CHAVE);
    if (salvo) return JSON.parse(salvo);
  } catch {
    /* localStorage indisponível */
  }
  return gerarDemo();
}
function salvar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(db));
  } catch {
    /* sem persistência, segue em memória */
  }
  ouvintes.forEach((fn) => fn());
}

const novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const agora = () => new Date().toISOString();
const colecao = (nome) => (db[nome] ||= {});

function aplicaFiltros(itens, filtros = []) {
  return itens.filter((x) =>
    filtros.every(([campo, op, valor]) => {
      const v = x[campo];
      if (op === '==') return v === valor;
      if (op === '>=') return v >= valor;
      if (op === '<=') return v <= valor;
      if (op === 'in') return valor.includes(v);
      return true;
    }),
  );
}

export const modo = 'demo';

export async function listar(nome, filtros) {
  return aplicaFiltros(Object.values(colecao(nome)), filtros).map((x) => structuredClone(x));
}
export async function obter(nome, id) {
  const x = colecao(nome)[id];
  return x ? structuredClone(x) : null;
}
export async function criar(nome, dados) {
  const id = dados.id || novoId();
  colecao(nome)[id] = { ...dados, id, criadoEm: agora() };
  salvar();
  return id;
}
export async function definir(nome, id, dados) {
  colecao(nome)[id] = { ...dados, id };
  salvar();
}
export async function atualizar(nome, id, dados) {
  const atual = colecao(nome)[id];
  if (!atual) throw new Error('Registro não encontrado');
  colecao(nome)[id] = { ...atual, ...dados, atualizadoEm: agora() };
  salvar();
}
export async function remover(nome, id) {
  delete colecao(nome)[id];
  salvar();
}
export function observar(nome, filtros, callback) {
  const emitir = () => listar(nome, filtros).then(callback);
  ouvintes.add(emitir);
  emitir();
  return () => ouvintes.delete(emitir);
}

// ---------- agenda (mesma lógica de "slots" da api) ----------
export async function reservar(dados, intervaloMin) {
  const chaves = slotsDoAtendimento(dados.hora, dados.duracaoMin, intervaloMin).map((h) => `${dados.data}_${h}`);
  if (chaves.some((k) => colecao('slots')[k])) throw new Error('Esse horário acabou de ser ocupado.');
  const id = novoId();
  chaves.forEach((k) => (colecao('slots')[k] = { agendamentoId: id }));
  colecao('agendamentos')[id] = { ...dados, id, slots: chaves, criadoEm: agora(), atualizadoEm: agora() };
  salvar();
  return id;
}
export async function remarcar(id, data, hora, intervaloMin) {
  const a = colecao('agendamentos')[id];
  const novas = slotsDoAtendimento(hora, a.duracaoMin, intervaloMin).map((h) => `${data}_${h}`);
  if (novas.some((k) => colecao('slots')[k] && colecao('slots')[k].agendamentoId !== id)) {
    throw new Error('Esse horário acabou de ser ocupado.');
  }
  (a.slots || []).forEach((k) => delete colecao('slots')[k]);
  novas.forEach((k) => (colecao('slots')[k] = { agendamentoId: id }));
  colecao('agendamentos')[id] = { ...a, data, hora, slots: novas, status: 'agendado', lembretesEnviados: {}, atualizadoEm: agora() };
  salvar();
}
export async function cancelar(id, motivo = '') {
  const a = colecao('agendamentos')[id];
  (a.slots || []).forEach((k) => delete colecao('slots')[k]);
  colecao('agendamentos')[id] = { ...a, status: 'cancelado', slots: [], motivoCancelamento: motivo, atualizadoEm: agora() };
  salvar();
}

// ---------- autenticação demo ----------
function usuarioDaSessao() {
  try {
    const uid = sessionStorage.getItem(CHAVE_SESSAO);
    return uid ? colecao('usuarios')[uid] || null : null;
  } catch {
    return null;
  }
}
export function observarUsuario(cb) {
  ouvintesAuth.add(cb);
  cb(usuarioDaSessao());
  return () => ouvintesAuth.delete(cb);
}
export async function entrar(email, senha) {
  const u = USUARIOS_DEMO.find((x) => x.email === email.trim().toLowerCase() && x.senha === senha);
  const extra = Object.values(colecao('usuarios')).find((x) => x.email === email.trim().toLowerCase() && x.senhaDemo === senha);
  const achado = u || extra;
  if (!achado) throw new Error('E-mail ou senha inválidos.');
  try {
    sessionStorage.setItem(CHAVE_SESSAO, achado.uid);
  } catch {
    /* ignora */
  }
  ouvintesAuth.forEach((fn) => fn(usuarioDaSessao() || achado));
}
export async function sair() {
  try {
    sessionStorage.removeItem(CHAVE_SESSAO);
  } catch {
    /* ignora */
  }
  ouvintesAuth.forEach((fn) => fn(null));
}
export async function criarUsuario({ nome, email, senha, papel, crmv }) {
  const uid = novoId();
  colecao('usuarios')[uid] = { uid, id: uid, nome, email: email.trim().toLowerCase(), papel, crmv: crmv || '', senhaDemo: senha };
  salvar();
}

// ---------- página pública do tutor ----------
export async function atendimentoPublico(token) {
  const a = Object.values(colecao('agendamentos')).find((x) => x.tokenPublico === token && x.status === 'concluido');
  if (!a) return null;
  const c = colecao('config').clinica;
  return {
    clinica: { nome: c.nome, telefone: c.telefone, endereco: c.endereco },
    tutorNome: a.tutorNome.split(' ')[0],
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

export function restaurarDemo() {
  db = gerarDemo();
  salvar();
}
