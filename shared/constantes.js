// Constantes compartilhadas entre a api (Node) e o painel web (React).

export const FUSO = 'America/Sao_Paulo';

export const STATUS = {
  agendado: { id: 'agendado', nome: 'Agendado', cor: '#6b8afd' },
  confirmado: { id: 'confirmado', nome: 'Confirmado', cor: '#2bb59a' },
  em_atendimento: { id: 'em_atendimento', nome: 'Em atendimento', cor: '#f0a43a' },
  concluido: { id: 'concluido', nome: 'Concluído', cor: '#8a94a6' },
  cancelado: { id: 'cancelado', nome: 'Cancelado', cor: '#e5646b' },
  faltou: { id: 'faltou', nome: 'Faltou', cor: '#b56be5' },
};

// Colunas do kanban, na ordem em que aparecem.
export const COLUNAS_KANBAN = ['agendado', 'confirmado', 'em_atendimento', 'concluido'];

// Status que ocupam horário na agenda.
export const STATUS_ATIVOS = ['agendado', 'confirmado', 'em_atendimento', 'concluido'];

export const ESPECIES = ['Cão', 'Gato', 'Outro'];

export const PAPEIS = {
  doutora: 'Doutora',
  secretaria: 'Secretária',
};

export const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const DIAS_SEMANA_CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

// Configuração inicial da clínica (gravada em config/clinica no primeiro uso).
export const CONFIG_PADRAO = {
  nome: 'Clínica Veterinária Patas e Focinhos',
  telefone: '',
  endereco: '',
  intervaloMin: 30, // grade da agenda
  diasAgendaveis: 21, // até quantos dias à frente o bot oferece
  antecedenciaMinHoras: 2, // não oferecer horários muito em cima da hora
  funcionamento: {
    0: [],
    1: [['08:00', '12:00'], ['14:00', '18:00']],
    2: [['08:00', '12:00'], ['14:00', '18:00']],
    3: [['08:00', '12:00'], ['14:00', '18:00']],
    4: [['08:00', '12:00'], ['14:00', '18:00']],
    5: [['08:00', '12:00'], ['14:00', '18:00']],
    6: [['08:00', '12:00']],
  },
  servicos: [
    { id: 'consulta', nome: 'Consulta', duracaoMin: 30, ativo: true },
    { id: 'vacina', nome: 'Vacina', duracaoMin: 30, ativo: true },
    { id: 'retorno', nome: 'Retorno', duracaoMin: 30, ativo: true },
    { id: 'exame', nome: 'Exames', duracaoMin: 60, ativo: true },
  ],
  lembretes: {
    ativo: true,
    diasAntes: [7, 1], // dias antes da consulta
    hora: '09:00', // horário de envio
  },
  urlPublica: '', // ex.: https://patas-e-focinhos.web.app (usado no link do resumo)
};
