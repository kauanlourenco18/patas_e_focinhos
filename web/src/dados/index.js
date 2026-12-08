// Escolhe o adaptador de dados: Firebase (se configurado) ou modo demo (localStorage).
import * as local from './local.js';

const usarFirebase = Boolean(import.meta.env.VITE_FIREBASE_API_KEY);

export const dados = usarFirebase ? await import('./firebase.js') : local;
