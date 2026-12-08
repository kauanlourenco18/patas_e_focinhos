import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG_PADRAO } from '../../shared/constantes.js';
import { horariosLivres, diasComHorario, somaDias, inicioDaSemana, diaDaSemana } from '../../shared/horarios.js';

const config = { ...CONFIG_PADRAO, antecedenciaMinHoras: 2 };
const agora = { data: '2026-12-09', hora: '06:00' }; // quarta-feira

test('dia útil tem 16 horários de 30 min', () => {
  const livres = horariosLivres({ config, data: '2026-12-10', duracaoMin: 30, agora });
  assert.equal(livres.length, 16);
  assert.equal(livres[0], '08:00');
  assert.equal(livres.at(-1), '17:30');
});

test('serviço de 60 min não ultrapassa o fim do turno', () => {
  const livres = horariosLivres({ config, data: '2026-12-10', duracaoMin: 60, agora });
  assert.ok(!livres.includes('11:30'));
  assert.ok(livres.includes('11:00'));
});

test('domingo fechado e sábado só de manhã', () => {
  assert.deepEqual(horariosLivres({ config, data: '2026-12-13', duracaoMin: 30, agora }), []);
  assert.equal(horariosLivres({ config, data: '2026-12-12', duracaoMin: 30, agora }).length, 8);
});

test('agendamento ocupa os horários do serviço', () => {
  const agendamentos = [{ data: '2026-12-10', hora: '09:00', duracaoMin: 60, status: 'agendado' }];
  const livres = horariosLivres({ config, data: '2026-12-10', duracaoMin: 30, agendamentos, agora });
  assert.ok(!livres.includes('09:00'));
  assert.ok(!livres.includes('09:30'));
  assert.ok(livres.includes('10:00'));
  // para um serviço de 60 min, 08:30 também fica impossível
  assert.ok(!horariosLivres({ config, data: '2026-12-10', duracaoMin: 60, agendamentos, agora }).includes('08:30'));
});

test('agendamento cancelado libera o horário', () => {
  const agendamentos = [{ data: '2026-12-10', hora: '09:00', duracaoMin: 30, status: 'cancelado' }];
  assert.ok(horariosLivres({ config, data: '2026-12-10', duracaoMin: 30, agendamentos, agora }).includes('09:00'));
});

test('bloqueios: dia, manhã, tarde e intervalo', () => {
  const data = '2026-12-10';
  const h = (b) => horariosLivres({ config, data, duracaoMin: 30, bloqueios: [b], agora });
  assert.equal(h({ dataInicio: data, periodo: 'dia' }).length, 0);
  assert.ok(h({ dataInicio: data, periodo: 'manha' }).every((x) => x >= '14:00'));
  assert.ok(h({ dataInicio: data, periodo: 'tarde' }).every((x) => x < '12:00'));
  const intervalo = h({ dataInicio: data, periodo: 'horario', horaInicio: '15:00', horaFim: '16:00' });
  assert.ok(!intervalo.includes('15:00') && !intervalo.includes('15:30') && intervalo.includes('16:00'));
  // bloqueio de vários dias
  const ferias = { dataInicio: '2026-12-09', dataFim: '2026-12-11', periodo: 'dia' };
  assert.equal(h(ferias).length, 0);
});

test('antecedência mínima no dia de hoje', () => {
  const livres = horariosLivres({ config, data: '2026-12-09', duracaoMin: 30, agora: { data: '2026-12-09', hora: '10:10' } });
  assert.equal(livres[0], '14:00'); // 10:10 + 2h = 12:10 -> próximo turno
});

test('dias com horário pula domingo e respeita o limite', () => {
  const dias = diasComHorario({ config, duracaoMin: 30, agora, limite: 8 });
  assert.equal(dias.length, 8);
  assert.ok(dias.every((d) => diaDaSemana(d.data) !== 0));
});

test('utilitários de data', () => {
  assert.equal(somaDias('2026-12-31', 1), '2027-01-01');
  assert.equal(inicioDaSemana('2026-12-13'), '2026-12-07');
  assert.equal(inicioDaSemana('2026-12-07'), '2026-12-07');
});
