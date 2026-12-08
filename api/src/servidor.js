// Servidor HTTP chamado pelo n8n (e pela página pública do tutor).
// Substitui o Cloud Functions: roda no mesmo Docker do n8n.

import express from 'express';
import cors from 'cors';
import { criarBot } from './bot/fluxo.js';
import { lerWebhook, paraMeta } from './bot/whatsapp.js';
import { enviosPendentes, confirmarEnvio, atendimentoPublico } from './envios.js';

const PORTA = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY;
const ORIGENS = (process.env.CORS_ORIGINS || '*').split(',').map((s) => s.trim());

async function carregarRepo() {
  if (process.env.REPO === 'memoria') {
    const { criarRepoMemoria } = await import('./repo/memoria.js');
    console.log('⚠️  Rodando com repositório em memória (os dados somem ao reiniciar).');
    return criarRepoMemoria();
  }
  const { criarRepoFirestore } = await import('./repo/firestore.js');
  return criarRepoFirestore();
}

const repo = await carregarRepo();
const bot = criarBot({ repo });
const app = express();
app.use(express.json({ limit: '1mb' }));

const exigeChave = (req, res, next) => {
  if (!API_KEY) return res.status(500).json({ erro: 'API_KEY não configurada no servidor' });
  if (req.get('x-api-key') !== API_KEY) return res.status(401).json({ erro: 'Chave inválida' });
  next();
};

// A Meta reenvia o mesmo webhook se demorar a receber 200; evitamos processar duas vezes.
const vistos = new Set();
const jaVisto = (id) => {
  if (!id) return false;
  if (vistos.has(id)) return true;
  vistos.add(id);
  if (vistos.size > 5000) vistos.delete(vistos.values().next().value);
  return false;
};

// Fila por telefone: mensagens do mesmo tutor são processadas em ordem.
const filas = new Map();
const emFila = (tel, fn) => {
  const anterior = filas.get(tel) || Promise.resolve();
  const atual = anterior.then(fn, fn);
  filas.set(tel, atual.catch(() => {}));
  return atual;
};

app.get('/saude', (_req, res) => res.json({ ok: true }));

// n8n repassa aqui o corpo do webhook da Meta e recebe de volta as mensagens a enviar.
app.post('/bot/mensagem', exigeChave, async (req, res) => {
  try {
    const envios = [];
    for (const entrada of lerWebhook(req.body)) {
      if (jaVisto(entrada.mensagemId)) continue;
      const saidas = await emFila(entrada.telefone, () => bot.processar(entrada));
      for (const s of saidas) envios.push({ to: entrada.telefone, payload: paraMeta(entrada.telefone, s) });
    }
    res.json({ envios });
  } catch (e) {
    console.error('Erro no bot:', e);
    res.status(500).json({ erro: 'Falha ao processar mensagem' });
  }
});

// Lembretes e resumos que precisam sair agora.
app.get('/envios/pendentes', exigeChave, async (_req, res) => {
  try {
    res.json({ envios: await enviosPendentes(repo) });
  } catch (e) {
    console.error('Erro ao listar envios:', e);
    res.status(500).json({ erro: 'Falha ao listar envios' });
  }
});

// n8n avisa que enviou (para não mandar de novo).
app.post('/envios/confirmar', exigeChave, async (req, res) => {
  const ok = await confirmarEnvio(repo, req.body || {});
  res.status(ok ? 200 : 404).json({ ok });
});

// Página pública do tutor (link do resumo).
app.get('/publico/atendimento/:token', cors({ origin: ORIGENS.includes('*') ? '*' : ORIGENS }), async (req, res) => {
  const dados = await atendimentoPublico(repo, req.params.token);
  if (!dados) return res.status(404).json({ erro: 'Atendimento não encontrado' });
  res.json(dados);
});

app.listen(PORTA, () => console.log(`API Patas e Focinhos ouvindo na porta ${PORTA}`));
