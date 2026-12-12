import { useMemo, useState } from 'react';
import { MessageCircle, User, Stethoscope } from 'lucide-react';
import { COLUNAS_KANBAN, STATUS } from '@shared/constantes.js';
import { formataData, agoraNoFuso } from '@shared/horarios.js';
import { useAviso, useColecao } from '../contexto.jsx';
import { dados } from '../dados/index.js';
import { AgendamentoModal, ConcluirModal } from '../componentes/Agendamentos.jsx';
import { NavSemana, useSemana } from './Agenda.jsx';
import { linkWhatsApp, ordenaAgendamentos } from '../util.js';
import { IconeEspecie } from '../componentes/Icones.jsx';

export default function Kanban() {
  const semana = useSemana();
  const avisar = useAviso();
  const filtro = useMemo(() => [['data', '>=', semana.inicio], ['data', '<=', semana.fim]], [semana.inicio, semana.fim]);
  const agendamentos = useColecao('agendamentos', filtro);
  const [arrastando, setArrastando] = useState(null);
  const [alvo, setAlvo] = useState(null);
  const [aberto, setAberto] = useState(null);
  const [concluir, setConcluir] = useState(null);
  const hoje = agoraNoFuso().data;

  const lista = ordenaAgendamentos(agendamentos || []);
  const fora = lista.filter((a) => !COLUNAS_KANBAN.includes(a.status));

  async function soltar(status) {
    setAlvo(null);
    const a = lista.find((x) => x.id === arrastando);
    setArrastando(null);
    if (!a || a.status === status) return;
    if (status === 'concluido') return setConcluir(a);
    await dados.atualizar('agendamentos', a.id, { status });
    avisar(`${a.petNome}: ${STATUS[status].nome}`);
  }

  return (
    <>
      <div className="cabecalho">
        <div>
          <h1>Semana</h1>
          <p className="sub">
            Arraste os cards para mudar o status.
            {fora.length > 0 && ` ${fora.length} cancelado(s) ou falta(s) nesta semana não aparecem aqui.`}
          </p>
        </div>
        <div className="acoes">
          <NavSemana semana={semana} />
        </div>
      </div>

      <div className="kanban">
        {COLUNAS_KANBAN.map((status) => {
          const cards = lista.filter((a) => a.status === status);
          return (
            <section
              key={status}
              className={`coluna vidro ${alvo === status ? 'alvo' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setAlvo(status);
              }}
              onDragLeave={() => setAlvo(null)}
              onDrop={() => soltar(status)}
            >
              <div className="coluna-topo">
                <span className="tag tag-ponto" style={{ color: STATUS[status].cor, background: `${STATUS[status].cor}1a` }}>
                  {STATUS[status].nome}
                </span>
                <span className="qtd">{cards.length}</span>
              </div>
              {agendamentos === null && <div className="carregando">Carregando…</div>}
              {agendamentos && cards.length === 0 && <div className="vazio" style={{ padding: 20 }}>Nada por aqui</div>}
              {cards.map((a) => (
                <article
                  key={a.id}
                  className={`card ${arrastando === a.id ? 'arrastando' : ''}`}
                  draggable={a.status !== 'concluido'}
                  onDragStart={() => setArrastando(a.id)}
                  onDragEnd={() => setArrastando(null)}
                  onClick={() => setAberto(a)}
                >
                  <div className="card-topo">
                    <span style={{ color: a.data === hoje ? 'var(--primaria)' : undefined }}>
                      {a.data === hoje ? 'Hoje' : formataData(a.data)} · {a.hora}
                    </span>
                    {a.origem === 'chatbot' && <span className="tag">WhatsApp</span>}
                  </div>
                  <h4>
                    <IconeEspecie especie={a.petEspecie} /> {a.petNome}
                  </h4>
                  <div className="linha">
                    <Stethoscope size={14} /> {a.servicoNome}
                  </div>
                  <div className="linha">
                    <User size={14} /> {a.tutorNome}
                  </div>
                  {(a.resumo || a.observacoes) && <div className="resumo">{(a.resumo || a.observacoes).slice(0, 110)}</div>}
                  <div className="card-acoes" onClick={(e) => e.stopPropagation()}>
                    <a className="btn btn-p" href={linkWhatsApp(a.tutorTelefone)} target="_blank" rel="noreferrer" title="Falar com o tutor">
                      <MessageCircle size={14} /> WhatsApp
                    </a>
                  </div>
                </article>
              ))}
            </section>
          );
        })}
      </div>

      {aberto && <AgendamentoModal agendamento={aberto} aoFechar={() => setAberto(null)} />}
      {concluir && <ConcluirModal agendamento={concluir} aoFechar={() => setConcluir(null)} />}
    </>
  );
}
