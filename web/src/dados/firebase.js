// Adaptador do Firebase (Auth + Firestore). Ativado quando VITE_FIREBASE_API_KEY está preenchida.
import { initializeApp, deleteApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  createUserWithEmailAndPassword,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  runTransaction,
} from 'firebase/firestore';
import { slotsDoAtendimento } from '@shared/horarios.js';

const configFirebase = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(configFirebase);
const auth = getAuth(app);
const db = getFirestore(app);
const agora = () => new Date().toISOString();

export const modo = 'firebase';

const montaQuery = (nome, filtros = []) => query(collection(db, nome), ...filtros.map(([c, op, v]) => where(c, op, v)));
const comId = (d) => ({ id: d.id, ...d.data() });

export async function listar(nome, filtros) {
  return (await getDocs(montaQuery(nome, filtros))).docs.map(comId);
}
export async function obter(nome, id) {
  const s = await getDoc(doc(db, nome, id));
  return s.exists() ? comId(s) : null;
}
export async function criar(nome, dados) {
  const ref = await addDoc(collection(db, nome), { ...dados, criadoEm: agora() });
  return ref.id;
}
export async function definir(nome, id, dados) {
  await setDoc(doc(db, nome, id), dados);
}
export async function atualizar(nome, id, dados) {
  await updateDoc(doc(db, nome, id), { ...dados, atualizadoEm: agora() });
}
export async function remover(nome, id) {
  await deleteDoc(doc(db, nome, id));
}
export function observar(nome, filtros, callback) {
  return onSnapshot(
    montaQuery(nome, filtros),
    (snap) => callback(snap.docs.map(comId)),
    (erro) => console.error(`Erro ao observar ${nome}:`, erro),
  );
}

// ---------- agenda: reservas com transação (igual à api) ----------
export async function reservar(dados, intervaloMin) {
  const chaves = slotsDoAtendimento(dados.hora, dados.duracaoMin, intervaloMin).map((h) => `${dados.data}_${h}`);
  const ref = doc(collection(db, 'agendamentos'));
  await runTransaction(db, async (tx) => {
    const snaps = await Promise.all(chaves.map((k) => tx.get(doc(db, 'slots', k))));
    if (snaps.some((s) => s.exists())) throw new Error('Esse horário acabou de ser ocupado.');
    chaves.forEach((k) => tx.set(doc(db, 'slots', k), { agendamentoId: ref.id }));
    tx.set(ref, { ...dados, slots: chaves, criadoEm: agora(), atualizadoEm: agora() });
  });
  return ref.id;
}
export async function remarcar(id, data, hora, intervaloMin) {
  const ref = doc(db, 'agendamentos', id);
  await runTransaction(db, async (tx) => {
    const a = (await tx.get(ref)).data();
    const novas = slotsDoAtendimento(hora, a.duracaoMin, intervaloMin).map((h) => `${data}_${h}`);
    const snaps = await Promise.all(novas.map((k) => tx.get(doc(db, 'slots', k))));
    if (snaps.some((s) => s.exists() && s.data().agendamentoId !== id)) throw new Error('Esse horário acabou de ser ocupado.');
    (a.slots || []).filter((k) => !novas.includes(k)).forEach((k) => tx.delete(doc(db, 'slots', k)));
    novas.forEach((k) => tx.set(doc(db, 'slots', k), { agendamentoId: id }));
    tx.update(ref, { data, hora, slots: novas, status: 'agendado', lembretesEnviados: {}, atualizadoEm: agora() });
  });
}
export async function cancelar(id, motivo = '') {
  const ref = doc(db, 'agendamentos', id);
  await runTransaction(db, async (tx) => {
    const a = (await tx.get(ref)).data();
    (a.slots || []).forEach((k) => tx.delete(doc(db, 'slots', k)));
    tx.update(ref, { status: 'cancelado', slots: [], motivoCancelamento: motivo, atualizadoEm: agora() });
  });
}

// ---------- autenticação ----------
export function observarUsuario(cb) {
  return onAuthStateChanged(auth, async (u) => {
    if (!u) return cb(null);
    const perfil = await getDoc(doc(db, 'usuarios', u.uid));
    if (!perfil.exists()) {
      cb({ uid: u.uid, email: u.email, semPerfil: true });
      return;
    }
    cb({ uid: u.uid, email: u.email, ...perfil.data() });
  });
}
export async function entrar(email, senha) {
  try {
    await signInWithEmailAndPassword(auth, email.trim(), senha);
  } catch (e) {
    throw new Error(e.code === 'auth/invalid-credential' ? 'E-mail ou senha inválidos.' : 'Não foi possível entrar. Tente de novo.');
  }
}
export async function sair() {
  await signOut(auth);
}

// A doutora cria o acesso da secretária sem sair da própria conta:
// usamos uma segunda instância do app só para o cadastro.
export async function criarUsuario({ nome, email, senha, papel, crmv }) {
  const secundario = initializeApp(configFirebase, `cadastro-${Date.now()}`);
  try {
    const cred = await createUserWithEmailAndPassword(getAuth(secundario), email.trim(), senha);
    await setDoc(doc(db, 'usuarios', cred.user.uid), { nome, email: email.trim().toLowerCase(), papel, crmv: crmv || '', criadoEm: agora() });
    await signOut(getAuth(secundario));
  } finally {
    await deleteApp(secundario);
  }
}

// ---------- página pública do tutor (dados vêm da api, não do Firestore) ----------
export async function atendimentoPublico(token) {
  const base = import.meta.env.VITE_API_URL;
  const r = await fetch(`${base}/publico/atendimento/${encodeURIComponent(token)}`);
  if (!r.ok) return null;
  return r.json();
}

export function restaurarDemo() {}
