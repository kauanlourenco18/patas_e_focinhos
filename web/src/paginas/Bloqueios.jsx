import { useState } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { agoraNoFuso, bloqueado, slotsDoAtendimento } from '@shared/horarios.js';
import { useAviso, useColecao, useConfig, useUsuario } from '../contexto.jsx';
import { dados } from '../dados/index.js';
import { Campo } from '../componentes/Modal.jsx';
import { dataCurta } from '../util.js';

const PERIODOS = { dia: 'Dia inteiro', manha: 'Manhã', tarde: 'Tarde', horario: 'Intervalo de horário' };
const ATIVOS = [['status', 'in', ['agendado', 'confirmado']]];

export default function Bloqueios() {
  const usuario = useUsuario();
  const config = useConfig();
  const avisar = useAviso();
  const bloqueios = useColecao('bloqueios');
  const ativos = useColecao('agendamentos', ATIVOS);
  const hoje = agoraNoFuso().data;
  const vazio = { dataInicio: hoje, dataFim: hoje, periodo: 'dia', horaInicio: '08:00', horaFim: '12:00', motivo: '' };
  const [f, setF] = useState(vazio);
  const podeEditar = usuario.papel === 'doutora';
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const conflitos = (b) =>
    (ativos || []).filter((a) =>
      slotsDoAtendimento(a.hora, a.duracaoMin || 30, config.intervaloMin).some((h) => bloqueado([b], a.data, h, config.intervaloMin)),
    );

  async function salvar(e) {
    e.preventDefault();
    const b = { ...f, dataFim: f.dataFim < f.dataInicio ? f.dataInicio : f.dataFim, criadoPor: usuario.nome };
    if (b.periodo !== 'horario') {
      delete b.horaInicio;
      delete b.horaFim;
    }
    await dados.criar('bloqueios', b);
    const c = conflitos(b);
    avisar(c.length ? `Bloqueio criado. Atenção: ${c.length} agendamento(s) nesse período continuam marcados.` : 'Bloqueio criado', c.length ? 'erro' : 'ok');
    setF(vazio);
  }

  const lista = (bloqueios || [])
    .filter((b) => (b.dataFim || b.dataInicio) >= hoje)
    .sort((a, b) => a.dataInicio.localeCompare(b.dataInicio));

  return (
    <>
      <div className="cabecalho">
        <div>
          <h1>Bloqueios</h1>
          <p className="sub">Dias ou períodos em que a doutora não atende. O chatbot não oferece esses horários.</p>
        </div>
      </div>

      {podeEditar ? (
        <form className="vidro painel" onSubmit={salvar}>
          <h3 style={{ marginBottom: 14 }}>Novo bloqueio</h3>
          <div className="grade-form">
            <Campo rotulo="De">
              <input type="date" value={f.dataInicio} min={hoje} onChange={set('dataInicio')} required />
            </Campo>
            <Campo rotulo="Até">
              <input type="date" value={f.dataFim} min={f.dataInicio} onChange={set('dataFim')} required />
            </Campo>
            <Campo rotulo="Período">
              <select value={f.periodo} onChange={set('periodo')}>
                {Object.entries(PERIODOS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Campo>
            {f.periodo === 'horario' && (
              <>
                <Campo rotulo="Das">
                  <input type="time" value={f.horaInicio} onChange={set('horaInicio')} step={1800} />
                </Campo>
                <Campo rotulo="Até">
                  <input type="time" value={f.horaFim} onChange={set('horaFim')} step={1800} />
                </Campo>
              </>
            )}
            <Campo rotulo="Motivo (interno)">
              <input value={f.motivo} onChange={set('motivo')} placeholder="Ex.: cirurgia, férias, curso" />
            </Campo>
          </div>
          {ativos && conflitos(f).length > 0 && (
            <div className="alerta" style={{ marginTop: 14 }}>
              Já existem {conflitos(f).length} agendamento(s) nesse período. O bloqueio não cancela ninguém: remarque pelo painel e avise os
              tutores.
            </div>
          )}
          <div className="modal-rodape">
            <button className="btn btn-primario">
              <Plus size={16} /> Bloquear
            </button>
          </div>
        </form>
      ) : (
        <div className="alerta">Somente a doutora pode criar ou remover bloqueios.</div>
      )}

      <div className="vidro painel">
        <h3 style={{ marginBottom: 6 }}>Bloqueios ativos e futuros</h3>
        {bloqueios === null ? (
          <div className="carregando">Carregando…</div>
        ) : lista.length === 0 ? (
          <div className="vazio">Nenhum bloqueio.</div>
        ) : (
          <table className="tabela">
            <thead>
              <tr>
                <th>Período</th>
                <th>Horário</th>
                <th>Motivo</th>
                <th>Conflitos</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {lista.map((b) => (
                <tr key={b.id}>
                  <td>{b.dataInicio === b.dataFim || !b.dataFim ? dataCurta(b.dataInicio) : `${dataCurta(b.dataInicio)} até ${dataCurta(b.dataFim)}`}</td>
                  <td>{b.periodo === 'horario' ? `${b.horaInicio} – ${b.horaFim}` : PERIODOS[b.periodo]}</td>
                  <td>{b.motivo || '—'}</td>
                  <td>{ativos ? conflitos(b).length || '—' : ''}</td>
                  <td style={{ textAlign: 'right' }}>
                    {podeEditar && (
                      <button
                        className="btn btn-fantasma btn-p btn-perigo"
                        onClick={async () => {
                          if (!window.confirm('Remover este bloqueio? Os horários voltam a aparecer no chatbot.')) return;
                          await dados.remover('bloqueios', b.id);
                          avisar('Bloqueio removido');
                        }}
                      >
                        <Trash2 size={15} /> Remover
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
