// Máquina de estados do chatbot de agendamento.
//
// O tutor só interage por botões e listas (sem triagem por texto).
// Os únicos textos livres aceitos são o nome do tutor e o nome do pet.
// O botão "Falar com atendente" aparece em todas as etapas.
//
// Entrada: { telefone, nomePerfil, tipo: 'texto'|'botao'|'lista'|'outro', texto, id }
// Saída:   lista de mensagens neutras ({ tipo: 'texto'|'botoes'|'lista', ... }),
//          convertidas para o formato da Meta em ./whatsapp.js

import { randomBytes } from 'node:crypto';
import {
  agoraNoFuso,
  somaDias,
  diferencaDias,
  formataData,
  horariosLivres,
  diasComHorario,
} from '../../../shared/horarios.js';
import { HorarioOcupado } from '../repo/erros.js';

const HORA = 3600 * 1000;
const EXPIRA_FLUXO = 2 * HORA; // conversa parada no meio volta ao menu
const EXPIRA_HUMANO = 12 * HORA; // atendimento humano sem resposta volta ao bot
const POR_PAGINA = 7;

// ---------- construtores de mensagem ----------
const texto = (t) => ({ tipo: 'texto', texto: t });
const botoes = (t, lista) => ({ tipo: 'botoes', texto: t, botoes: lista.map(([id, titulo]) => ({ id, titulo })) });
const lista = (t, botao, linhas) => ({ tipo: 'lista', texto: t, botao, linhas });

const BTN_ATENDENTE = ['ATENDENTE', 'Falar c/ atendente'];
const LINHA_ATENDENTE = { id: 'ATENDENTE', titulo: 'Falar com atendente', descricao: 'Uma pessoa da clínica te ajuda' };

const nomeValido = (t, max) => {
  const s = (t || '').trim().replace(/\s+/g, ' ');
  return s.length >= 2 && s.length <= max && /\p{L}/u.test(s) ? s : null;
};

export const gerarToken = () => randomBytes(16).toString('hex');

// Lembretes que já não fazem sentido (consulta marcada em cima da hora) nascem como "enviados".
export function flagsLembrete(config, hoje, data) {
  const flags = {};
  const diff = diferencaDias(hoje, data);
  for (const d of config.lembretes?.diasAntes || []) if (diff <= d) flags[d] = true;
  return flags;
}

export function criarBot({ repo, relogio = () => agoraNoFuso(), agoraMs = () => Date.now() }) {
  // ---------- dados de apoio ----------
  async function agendaDoPeriodo(c) {
    const ate = somaDias(c.agora.data, (c.config.diasAgendaveis || 21) + 1);
    let agendamentos = await repo.agendamentosEntre(c.agora.data, ate);
    // Na remarcação, o horário atual do próprio tutor conta como livre.
    if (c.dados.remarcarId) agendamentos = agendamentos.filter((a) => a.id !== c.dados.remarcarId);
    const bloqueios = await repo.bloqueiosEntre(c.agora.data, ate);
    return { agendamentos, bloqueios };
  }
  const servicoAtual = (c) => (c.config.servicos || []).find((s) => s.id === c.dados.servicoId);

  // ---------- telas (prompts) ----------
  const telas = {
    async menu(c, { saudacao = false } = {}) {
      const nome = c.tutor?.nome?.split(' ')[0];
      const t = saudacao
        ? `Olá${nome ? `, ${nome}` : ''}! 🐾 Sou o assistente virtual da *${c.config.nome}*.\nComo posso te ajudar?`
        : 'Posso ajudar em mais alguma coisa?';
      return [botoes(t, [['AGENDAR', 'Agendar consulta'], ['MEUS', 'Meus agendamentos'], BTN_ATENDENTE])];
    },

    async cad_confirma_nome(c) {
      return [
        botoes(
          `Para começar, como devemos te chamar? No WhatsApp seu nome aparece como *${c.dados.nomeSugerido}*.`,
          [['NOME_OK', 'Pode ser esse'], ['NOME_OUTRO', 'Digitar outro nome'], BTN_ATENDENTE],
        ),
      ];
    },

    async cad_nome() {
      return [botoes('Qual é o seu nome? É só digitar e enviar. ✍️', [BTN_ATENDENTE])];
    },

    async escolher_pet(c) {
      const pets = await repo.petsDoTutor(c.tutor.id);
      return [
        lista('Para qual pet é o atendimento? 🐾', 'Escolher pet', [
          ...pets.slice(0, 8).map((p) => ({
            id: `PET:${p.id}`,
            titulo: p.nome.slice(0, 24),
            descricao: [p.especie, p.raca].filter(Boolean).join(' · '),
          })),
          { id: 'PET_NOVO', titulo: 'Cadastrar outro pet', descricao: 'Adicionar um novo pet' },
          LINHA_ATENDENTE,
        ]),
      ];
    },

    async pet_nome() {
      return [botoes('Qual é o nome do seu pet? 🐶🐱 É só digitar e enviar.', [BTN_ATENDENTE])];
    },

    async pet_especie(c) {
      return [
        lista(`O(a) *${c.dados.novoPetNome}* é:`, 'Escolher espécie', [
          { id: 'ESP:Cão', titulo: 'Cão 🐶' },
          { id: 'ESP:Gato', titulo: 'Gato 🐱' },
          { id: 'ESP:Outro', titulo: 'Outro', descricao: 'Aves, roedores, répteis...' },
          LINHA_ATENDENTE,
        ]),
      ];
    },

    async servico(c) {
      const pet = await repo.getPet(c.dados.petId);
      const servicos = (c.config.servicos || []).filter((s) => s.ativo !== false).slice(0, 8);
      return [
        lista(`Qual serviço você precisa para o(a) *${pet?.nome || 'pet'}*?`, 'Ver serviços', [
          ...servicos.map((s) => ({ id: `SRV:${s.id}`, titulo: s.nome.slice(0, 24), descricao: `Duração: ${s.duracaoMin} min` })),
          { id: 'EMERGENCIA', titulo: '🚨 Emergência', descricao: 'Fale agora com a equipe' },
          LINHA_ATENDENTE,
        ]),
      ];
    },

    async dia(c) {
      const servico = servicoAtual(c);
      const { agendamentos, bloqueios } = await agendaDoPeriodo(c);
      const dias = diasComHorario({ config: c.config, duracaoMin: servico.duracaoMin, agendamentos, bloqueios, agora: c.agora, limite: 8 });
      if (!dias.length) {
        return [
          botoes(
            `😕 Não encontrei horários livres nos próximos ${c.config.diasAgendaveis} dias. Uma atendente pode encontrar um encaixe para você.`,
            [BTN_ATENDENTE, ['MENU', 'Voltar ao menu']],
          ),
        ];
      }
      return [
        lista(`📅 Escolha o dia para *${servico.nome}*:`, 'Ver dias', [
          ...dias.map((d) => ({
            id: `DIA:${d.data}`,
            titulo: formataData(d.data),
            descricao: `${d.livres} horário${d.livres > 1 ? 's' : ''} livre${d.livres > 1 ? 's' : ''}`,
          })),
          LINHA_ATENDENTE,
        ]),
      ];
    },

    async horario(c) {
      const servico = servicoAtual(c);
      const { agendamentos, bloqueios } = await agendaDoPeriodo(c);
      const livres = horariosLivres({ config: c.config, data: c.dados.data, duracaoMin: servico.duracaoMin, agendamentos, bloqueios, agora: c.agora });
      if (!livres.length) {
        c.etapa = 'dia';
        return [texto('😕 Esse dia acabou de lotar. Escolha outro, por favor.'), ...(await telas.dia(c))];
      }
      const pagina = c.dados.pagina || 0;
      const fatia = livres.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA);
      const temMais = livres.length > (pagina + 1) * POR_PAGINA;
      return [
        lista(`⏰ Horários livres em *${formataData(c.dados.data)}*:`, 'Ver horários', [
          ...fatia.map((h) => ({ id: `HORA:${h}`, titulo: h })),
          ...(temMais ? [{ id: 'MAIS', titulo: 'Mais horários', descricao: 'Ver os próximos horários' }] : []),
          { id: 'OUTRO_DIA', titulo: 'Escolher outro dia' },
          LINHA_ATENDENTE,
        ]),
      ];
    },

    async confirmar(c) {
      const pet = await repo.getPet(c.dados.petId);
      const servico = servicoAtual(c);
      const titulo = c.dados.remarcarId ? 'Confere a remarcação:' : 'Confere os dados do agendamento:';
      return [
        botoes(
          `${titulo}\n\n🐾 Pet: *${pet?.nome}*\n🩺 Serviço: ${servico.nome}\n📅 Dia: ${formataData(c.dados.data)}\n⏰ Horário: ${c.dados.hora}\n\nPosso confirmar?`,
          [['CONFIRMAR', 'Confirmar ✅'], ['OUTRO_HORARIO', 'Trocar horário'], BTN_ATENDENTE],
        ),
      ];
    },

    async meus(c) {
      const futuros = c.tutor
        ? (await repo.agendamentosDoTutor(c.tutor.id, c.agora.data)).filter((a) => ['agendado', 'confirmado'].includes(a.status))
        : [];
      if (!futuros.length) {
        c.etapa = 'menu';
        return [botoes('Você não tem agendamentos futuros. Quer marcar um?', [['AGENDAR', 'Agendar consulta'], BTN_ATENDENTE])];
      }
      return [
        lista('Seus próximos agendamentos:', 'Ver agendamentos', [
          ...futuros.slice(0, 8).map((a) => ({
            id: `AG:${a.id}`,
            titulo: `${formataData(a.data)} ${a.hora}`,
            descricao: `${a.petNome} · ${a.servicoNome}${a.status === 'confirmado' ? ' · confirmado' : ''}`,
          })),
          { id: 'MENU', titulo: 'Voltar ao menu' },
          LINHA_ATENDENTE,
        ]),
      ];
    },

    async gerenciar(c) {
      const a = await repo.getAgendamento(c.dados.agId);
      return [
        botoes(
          `🐾 *${a.petNome}* · ${a.servicoNome}\n📅 ${formataData(a.data)} às ${a.hora}\n\nO que você quer fazer?`,
          [['REMARCAR', 'Remarcar'], ['CANCELAR', 'Cancelar'], BTN_ATENDENTE],
        ),
      ];
    },

    async confirmar_cancelamento(c) {
      const a = await repo.getAgendamento(c.dados.agId);
      return [
        botoes(`Tem certeza que quer cancelar o agendamento de *${a.petNome}* em ${formataData(a.data)} às ${a.hora}?`, [
          ['CANCELAR_SIM', 'Sim, cancelar'],
          ['CANCELAR_NAO', 'Não, manter'],
          BTN_ATENDENTE,
        ]),
      ];
    },
  };

  // ---------- transições ----------
  const ir = async (c, etapa, extra = []) => {
    c.etapa = etapa;
    return [...extra, ...(await telas[etapa](c))];
  };
  const voltarMenu = (c, msgs) => {
    c.etapa = 'menu';
    c.dados = {};
    return msgs;
  };

  async function iniciarAgendamento(c) {
    c.dados = {};
    if (!c.tutor) {
      if (nomeValido(c.entrada.nomePerfil, 60)) {
        c.dados.nomeSugerido = nomeValido(c.entrada.nomePerfil, 60);
        return ir(c, 'cad_confirma_nome');
      }
      return ir(c, 'cad_nome');
    }
    return irParaPets(c);
  }

  async function irParaPets(c) {
    const pets = await repo.petsDoTutor(c.tutor.id);
    return ir(c, pets.length ? 'escolher_pet' : 'pet_nome');
  }

  async function criarTutor(c, nome) {
    c.tutor = await repo.criarTutor({ nome, telefone: c.telefone, origem: 'chatbot' });
    return irParaPets(c);
  }

  async function chamarAtendente(c, motivo = 'Pediu atendente') {
    await repo.criarSolicitacao({
      telefone: c.telefone,
      tutorId: c.tutor?.id || null,
      tutorNome: c.tutor?.nome || c.entrada.nomePerfil || '',
      motivo,
      etapaAnterior: c.etapa,
    });
    c.etapa = 'humano';
    c.dados = { humanoDesde: new Date(agoraMs()).toISOString() };
    if (motivo === 'Emergência') {
      const end = c.config.endereco ? `\n📍 ${c.config.endereco}` : '';
      return [
        texto(
          `🚨 Entendi, é uma emergência. Já avisei a equipe e uma atendente vai falar com você agora.\n\nSe o pet estiver sem respirar, convulsionando ou sangrando muito, venha direto para a clínica.${end}`,
        ),
      ];
    }
    return [texto('Certo! 🙋‍♀️ Já chamei uma atendente. Ela vai falar com você em instantes.')];
  }

  async function concluirReserva(c) {
    const servico = servicoAtual(c);
    const pet = await repo.getPet(c.dados.petId);
    let a;
    try {
      if (c.dados.remarcarId) {
        a = await repo.remarcar(c.dados.remarcarId, c.dados.data, c.dados.hora, c.config.intervaloMin);
        await repo.atualizarAgendamento(a.id, { lembretesEnviados: flagsLembrete(c.config, c.agora.data, a.data) });
      } else {
        a = await repo.reservar(
          {
            tutorId: c.tutor.id,
            tutorNome: c.tutor.nome,
            tutorTelefone: c.telefone,
            petId: pet.id,
            petNome: pet.nome,
            petEspecie: pet.especie || '',
            servicoId: servico.id,
            servicoNome: servico.nome,
            duracaoMin: servico.duracaoMin,
            data: c.dados.data,
            hora: c.dados.hora,
            status: 'agendado',
            origem: 'chatbot',
            observacoes: '',
            resumo: '',
            resumoEnviado: false,
            tokenPublico: gerarToken(),
            lembretesEnviados: flagsLembrete(c.config, c.agora.data, c.dados.data),
          },
          c.config.intervaloMin,
        );
      }
    } catch (e) {
      if (!(e instanceof HorarioOcupado)) throw e;
      c.dados.pagina = 0;
      return ir(c, 'horario', [texto('😕 Esse horário acabou de ser ocupado por outra pessoa. Escolha outro, por favor:')]);
    }
    const titulo = c.dados.remarcarId ? '✅ Remarcado!' : '✅ Agendamento confirmado!';
    const end = c.config.endereco ? `\n📍 ${c.config.endereco}` : '';
    const lembra = c.config.lembretes?.ativo ? '\n\nVocê vai receber um lembrete por aqui antes do atendimento.' : '';
    return voltarMenu(c, [
      texto(`${titulo}\n\n🐾 ${pet.nome} · ${servico.nome}\n📅 ${formataData(a.data)} às ${a.hora}${end}${lembra}`),
    ]);
  }

  // Handlers por etapa: retornam mensagens, ou null quando a entrada não serve.
  const handlers = {
    async menu(c, id) {
      if (id === 'AGENDAR') return iniciarAgendamento(c);
      if (id === 'MEUS') return ir(c, 'meus');
      return telas.menu(c, { saudacao: true });
    },
    async cad_confirma_nome(c, id) {
      if (id === 'NOME_OK') return criarTutor(c, c.dados.nomeSugerido);
      if (id === 'NOME_OUTRO') return ir(c, 'cad_nome');
      const nome = c.entrada.tipo === 'texto' && nomeValido(c.entrada.texto, 60);
      return nome ? criarTutor(c, nome) : null;
    },
    async cad_nome(c) {
      const nome = c.entrada.tipo === 'texto' && nomeValido(c.entrada.texto, 60);
      return nome ? criarTutor(c, nome) : null;
    },
    async escolher_pet(c, id) {
      if (id === 'PET_NOVO') return ir(c, 'pet_nome');
      if (id?.startsWith('PET:')) {
        const pet = await repo.getPet(id.slice(4));
        if (!pet || pet.tutorId !== c.tutor.id) return null;
        c.dados.petId = pet.id;
        return ir(c, 'servico');
      }
      return null;
    },
    async pet_nome(c) {
      const nome = c.entrada.tipo === 'texto' && nomeValido(c.entrada.texto, 40);
      if (!nome) return null;
      c.dados.novoPetNome = nome;
      return ir(c, 'pet_especie');
    },
    async pet_especie(c, id) {
      if (!id?.startsWith('ESP:')) return null;
      const pet = await repo.criarPet({ tutorId: c.tutor.id, nome: c.dados.novoPetNome, especie: id.slice(4), origem: 'chatbot' });
      c.dados.petId = pet.id;
      return ir(c, 'servico', [texto(`Prontinho, ${pet.nome} foi cadastrado(a)! 🎉`)]);
    },
    async servico(c, id) {
      if (id === 'EMERGENCIA') return chamarAtendente(c, 'Emergência');
      if (!id?.startsWith('SRV:')) return null;
      const srv = (c.config.servicos || []).find((s) => s.id === id.slice(4) && s.ativo !== false);
      if (!srv) return null;
      c.dados.servicoId = srv.id;
      return ir(c, 'dia');
    },
    async dia(c, id) {
      if (!id?.startsWith('DIA:')) return null;
      const data = id.slice(4);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || data < c.agora.data) return null;
      c.dados.data = data;
      c.dados.pagina = 0;
      return ir(c, 'horario');
    },
    async horario(c, id) {
      if (id === 'MAIS') {
        c.dados.pagina = (c.dados.pagina || 0) + 1;
        return ir(c, 'horario');
      }
      if (id === 'OUTRO_DIA') return ir(c, 'dia');
      if (!id?.startsWith('HORA:')) return null;
      const hora = id.slice(5);
      const { agendamentos, bloqueios } = await agendaDoPeriodo(c);
      const livres = horariosLivres({ config: c.config, data: c.dados.data, duracaoMin: servicoAtual(c).duracaoMin, agendamentos, bloqueios, agora: c.agora });
      if (!livres.includes(hora)) {
        c.dados.pagina = 0;
        return ir(c, 'horario', [texto('😕 Esse horário não está mais disponível. Escolha outro:')]);
      }
      c.dados.hora = hora;
      return ir(c, 'confirmar');
    },
    async confirmar(c, id) {
      if (id === 'CONFIRMAR') return concluirReserva(c);
      if (id === 'OUTRO_HORARIO') return ir(c, 'dia');
      return null;
    },
    async meus(c, id) {
      if (!id?.startsWith('AG:')) return null;
      const a = await repo.getAgendamento(id.slice(3));
      if (!a || a.tutorTelefone !== c.telefone) return null;
      c.dados = { agId: a.id };
      return ir(c, 'gerenciar');
    },
    async gerenciar(c, id) {
      const a = await repo.getAgendamento(c.dados.agId);
      if (!a || !['agendado', 'confirmado'].includes(a.status)) {
        return voltarMenu(c, [texto('Esse agendamento não está mais ativo.'), ...(await telas.menu(c))]);
      }
      if (id === 'REMARCAR') {
        c.dados = { remarcarId: a.id, petId: a.petId, servicoId: a.servicoId };
        return ir(c, 'dia');
      }
      if (id === 'CANCELAR') return ir(c, 'confirmar_cancelamento');
      return null;
    },
    async confirmar_cancelamento(c, id) {
      if (id === 'CANCELAR_SIM') {
        await repo.cancelar(c.dados.agId, 'Cancelado pelo tutor no WhatsApp');
        return voltarMenu(c, [texto('Agendamento cancelado ✅\nQuando quiser marcar de novo, é só mandar uma mensagem.')]);
      }
      if (id === 'CANCELAR_NAO') return voltarMenu(c, [texto('Combinado, seu agendamento continua marcado 👍')]);
      return null;
    },
  };

  // Botões dos templates de lembrete funcionam em qualquer etapa.
  async function tratarLembrete(c, id) {
    const [acao, agId] = id.split(':');
    const a = await repo.getAgendamento(agId);
    if (!a || a.tutorTelefone !== c.telefone || !['agendado', 'confirmado'].includes(a.status)) {
      return voltarMenu(c, [texto('Esse agendamento não está mais ativo.'), ...(await telas.menu(c))]);
    }
    if (acao === 'LEMBRETE_OK') {
      await repo.atualizarAgendamento(a.id, { status: 'confirmado', confirmadoEm: new Date(agoraMs()).toISOString() });
      return voltarMenu(c, [texto(`Presença confirmada ✅\nTe esperamos ${formataData(a.data)} às ${a.hora}. Até lá! 🐾`)]);
    }
    c.dados = { agId: a.id };
    return ir(c, 'gerenciar');
  }

  // ---------- ponto de entrada ----------
  async function processar(entrada) {
    const telefone = entrada.telefone;
    const config = await repo.getConfig();
    const salva = await repo.getConversa(telefone);
    const parado = salva?.atualizadoEm ? agoraMs() - Date.parse(salva.atualizadoEm) : 0;

    const c = {
      telefone,
      entrada,
      config,
      agora: relogio(),
      etapa: salva?.etapa || 'menu',
      dados: salva?.dados || {},
      tutor: await repo.tutorPorTelefone(telefone),
    };
    const id = entrada.id || null;

    let saidas;
    if (c.etapa === 'humano') {
      // Durante o atendimento humano o bot fica em silêncio.
      if (parado < EXPIRA_HUMANO) return [];
      voltarMenu(c, []);
    } else if (c.etapa !== 'menu' && parado > EXPIRA_FLUXO) {
      voltarMenu(c, []);
    }

    if (id === 'ATENDENTE') saidas = await chamarAtendente(c);
    else if (id === 'MENU') {
      voltarMenu(c, []);
      saidas = await telas.menu(c, { saudacao: true });
    }
    else if (id?.startsWith('LEMBRETE_')) saidas = await tratarLembrete(c, id);
    else {
      const handler = handlers[c.etapa] || handlers.menu;
      saidas = await handler(c, id);
      if (saidas === null) {
        const aviso =
          entrada.tipo === 'outro'
            ? 'Ainda não consigo entender áudios, fotos ou figurinhas 🙈. Toque em uma das opções:'
            : ['cad_nome', 'pet_nome', 'cad_confirma_nome'].includes(c.etapa)
              ? 'Não entendi 🤔'
              : 'Por favor, toque em uma das opções abaixo 👇';
        saidas = [texto(aviso), ...(await telas[c.etapa](c))];
      }
    }

    await repo.salvarConversa(telefone, { etapa: c.etapa, dados: c.dados, atualizadoEm: new Date(agoraMs()).toISOString() });
    return saidas;
  }

  return { processar };
}
