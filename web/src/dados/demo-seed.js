// Dados de exemplo do MODO DEMO (sem Firebase). As datas são relativas à semana atual.
import { CONFIG_PADRAO } from '@shared/constantes.js';
import { agoraNoFuso, inicioDaSemana, somaDias, slotsDoAtendimento } from '@shared/horarios.js';

export const USUARIOS_DEMO = [
  { uid: 'u-doutora', email: 'doutora@demo.com', senha: '123456', nome: 'Dra. Helena Prado', papel: 'doutora', crmv: 'CRMV-SP 12345' },
  { uid: 'u-secretaria', email: 'secretaria@demo.com', senha: '123456', nome: 'Juliana Alves', papel: 'secretaria' },
];

export function gerarDemo() {
  const hoje = agoraNoFuso().data;
  const seg = inicioDaSemana(hoje);
  const d = (n) => somaDias(seg, n);
  const tok = (i) => String(i).padStart(32, 'a').replace(/[^a-f0-9]/g, 'b');

  const tutores = [
    { id: 't1', nome: 'Maria Silva', telefone: '5517999990001', email: 'maria@email.com', endereco: 'Rua das Flores, 120', observacoes: '' },
    { id: 't2', nome: 'João Pereira', telefone: '5517999990002', email: '', endereco: '', observacoes: 'Prefere horários à tarde' },
    { id: 't3', nome: 'Ana Costa', telefone: '5517999990003', email: 'ana@email.com', endereco: '', observacoes: '' },
    { id: 't4', nome: 'Carla Mendes', telefone: '5517999990004', email: '', endereco: 'Av. Brasil, 45', observacoes: '' },
  ];
  const pets = [
    { id: 'p1', tutorId: 't1', nome: 'Rex', especie: 'Cão', raca: 'Labrador', sexo: 'Macho', nascimento: '2020-03-10', peso: '32', castrado: true, pelagem: 'Amarelo', alergias: 'Dipirona', observacoes: 'Fica agitado com outros cães', ativo: true },
    { id: 'p2', tutorId: 't1', nome: 'Mel', especie: 'Gato', raca: 'SRD', sexo: 'Fêmea', nascimento: '2022-07-01', peso: '4.1', castrado: true, pelagem: 'Tricolor', alergias: '', observacoes: '', ativo: true },
    { id: 'p3', tutorId: 't2', nome: 'Thor', especie: 'Cão', raca: 'Bulldog Francês', sexo: 'Macho', nascimento: '2021-11-20', peso: '12', castrado: false, pelagem: 'Tigrado', alergias: '', observacoes: 'Braquicefálico', ativo: true },
    { id: 'p4', tutorId: 't3', nome: 'Pipoca', especie: 'Outro', raca: 'Calopsita', sexo: 'Fêmea', nascimento: '2023-01-15', peso: '0.09', castrado: false, pelagem: '', alergias: '', observacoes: '', ativo: true },
    { id: 'p5', tutorId: 't4', nome: 'Luna', especie: 'Gato', raca: 'Siamês', sexo: 'Fêmea', nascimento: '2019-05-05', peso: '3.8', castrado: true, pelagem: 'Seal point', alergias: '', observacoes: '', ativo: true },
  ];
  const tutor = (id) => tutores.find((t) => t.id === id);
  const pet = (id) => pets.find((p) => p.id === id);
  const srv = (id) => CONFIG_PADRAO.servicos.find((s) => s.id === id);

  const base = [
    ['a1', 'p1', 'consulta', d(0), '08:30', 'concluido', 'Rex está bem, otite leve no ouvido esquerdo.'],
    ['a2', 'p3', 'vacina', d(0), '14:00', 'concluido', 'Vacina V10 aplicada.'],
    ['a3', 'p5', 'consulta', d(1), '09:00', 'confirmado'],
    ['a4', 'p2', 'vacina', d(1), '10:30', 'agendado'],
    ['a5', 'p4', 'consulta', d(2), '15:00', 'agendado'],
    ['a6', 'p1', 'retorno', d(3), '08:00', 'agendado'],
    ['a7', 'p3', 'exame', d(3), '14:30', 'confirmado'],
    ['a8', 'p5', 'vacina', d(4), '09:30', 'agendado'],
    ['a9', 'p2', 'consulta', d(5), '10:00', 'agendado'],
    ['a10', 'p4', 'retorno', d(7), '09:00', 'agendado'],
  ];
  const agendamentos = base.map(([id, petId, servicoId, data, hora, status, resumo], i) => {
    const p = pet(petId);
    const t = tutor(p.tutorId);
    const s = srv(servicoId);
    return {
      id,
      tutorId: t.id,
      tutorNome: t.nome,
      tutorTelefone: t.telefone,
      petId,
      petNome: p.nome,
      petEspecie: p.especie,
      servicoId,
      servicoNome: s.nome,
      duracaoMin: s.duracaoMin,
      data,
      hora,
      status,
      origem: i % 4 === 3 ? 'painel' : 'chatbot',
      observacoes: '',
      resumo: resumo || '',
      orientacoes: resumo ? 'Retornar se houver piora.' : '',
      resumoEnviado: !!resumo,
      tokenPublico: tok(i + 1),
      lembretesEnviados: {},
      slots: slotsDoAtendimento(hora, s.duracaoMin, 30).map((h) => `${data}_${h}`),
      criadoEm: new Date().toISOString(),
    };
  });

  const slots = {};
  agendamentos.forEach((a) => a.slots.forEach((k) => (slots[k] = { agendamentoId: a.id })));

  return {
    config: { clinica: { ...CONFIG_PADRAO, endereco: 'Rua dos Bichos, 100 - Centro', telefone: '(17) 3333-4444' } },
    usuarios: Object.fromEntries(USUARIOS_DEMO.map(({ senha, ...u }) => [u.uid, u])),
    tutores: Object.fromEntries(tutores.map((x) => [x.id, x])),
    pets: Object.fromEntries(pets.map((x) => [x.id, x])),
    agendamentos: Object.fromEntries(agendamentos.map((x) => [x.id, x])),
    slots,
    bloqueios: {
      b1: { id: 'b1', dataInicio: d(4), dataFim: d(4), periodo: 'tarde', motivo: 'Curso de atualização', criadoEm: new Date().toISOString() },
    },
    prontuarios: {
      pr1: {
        id: 'pr1',
        petId: 'p1',
        tutorId: 't1',
        agendamentoId: 'a1',
        data: d(0),
        peso: '32',
        temperatura: '38.6',
        anamnese: 'Tutora relata que o Rex coça a orelha esquerda há 3 dias.',
        exameFisico: 'Conduto auditivo esquerdo eritematoso, com cerúmen escuro.',
        diagnostico: 'Otite externa leve.',
        tratamento: 'Limpeza otológica + otológico tópico 2x/dia por 7 dias.',
        observacoes: '',
        autorNome: 'Dra. Helena Prado',
        criadoEm: new Date().toISOString(),
      },
    },
    documentos: {},
    solicitacoes: {
      s1: { id: 's1', telefone: '5517999990003', tutorId: 't3', tutorNome: 'Ana Costa', motivo: 'Pediu atendente', status: 'aberta', criadoEm: new Date(Date.now() - 12 * 60000).toISOString() },
    },
    conversas: {},
  };
}
