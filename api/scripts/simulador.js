// Simulador do chatbot no terminal, sem WhatsApp e sem Firebase.
// Uso: npm run simular
// Digite o número de uma opção para "tocar" nela, ou escreva um texto livre.

import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { criarBot } from '../src/bot/fluxo.js';
import { criarRepoMemoria } from '../src/repo/memoria.js';
import { agoraNoFuso, somaDias } from '../../shared/horarios.js';

const repo = criarRepoMemoria({
  bloqueios: [{ id: 'b1', dataInicio: somaDias(agoraNoFuso().data, 2), periodo: 'manha', motivo: 'Cirurgia' }],
});
const bot = criarBot({ repo });
const rl = readline.createInterface({ input: stdin, output: stdout });
let opcoes = [];

function mostrar(saidas) {
  opcoes = [];
  if (!saidas.length) console.log('\x1b[90m(bot em silêncio: atendimento humano)\x1b[0m');
  for (const s of saidas) {
    console.log(`\n\x1b[32m🤖 ${s.texto}\x1b[0m`);
    for (const o of s.botoes || s.linhas || []) {
      opcoes.push(o.id);
      const desc = o.descricao ? ` \x1b[90m— ${o.descricao}\x1b[0m` : '';
      console.log(`   [${opcoes.length}] ${o.titulo}${desc}`);
    }
  }
}

console.log('Simulador do chatbot Patas e Focinhos. Ctrl+C para sair.\n');
mostrar(await bot.processar({ telefone: '5517999990000', nomePerfil: 'Maria Teste', tipo: 'texto', texto: 'oi' }));

for (;;) {
  const linha = (await rl.question('\n👤 ')).trim();
  const n = Number(linha);
  const entrada =
    Number.isInteger(n) && n >= 1 && n <= opcoes.length
      ? { tipo: 'botao', id: opcoes[n - 1] }
      : linha === '/audio'
        ? { tipo: 'outro' }
        : { tipo: 'texto', texto: linha };
  mostrar(await bot.processar({ telefone: '5517999990000', nomePerfil: 'Maria Teste', ...entrada }));
}
