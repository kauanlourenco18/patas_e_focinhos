import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { DIAS_SEMANA_CURTO, STATUS } from '@shared/constantes.js';
import { agoraNoFuso, inicioDaSemana, somaDias, diaDaSemana, paraMin, paraHora, bloqueado } from '@shared/horarios.js';
import { useColecao, useConfig } from '../contexto.jsx';
import { AgendamentoModal, NovoAgendamentoModal } from '../componentes/Agendamentos.jsx';
import { IconeEspecie } from '../componentes/Icones.jsx';

export function useSemana() {
  const [inicio, setInicio] = useState(() => inicioDaSemana(agoraNoFuso().data));
  const fim = somaDias(inicio, 6);
  const rotulo = (() => {
    const f = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
    return `${f(inicio)} – ${f(fim)}`;
  })();
  return {
    inicio,
    fim,
    rotulo,
    anterior: () => setInicio(somaDias(inicio, -7)),
    proxima: () => setInicio(somaDias(inicio, 7)),
    hoje: () => setInicio(inicioDaSemana(agoraNoFuso().data)),
  };
}

export function NavSemana({ semana }) {
  return (
    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      <button className="btn btn-p" onClick={semana.hoje}>Hoje</button>
      <button className="btn btn-icone btn-p" onClick={semana.anterior} aria-label="Semana anterior">
        <ChevronLeft size={16} />
      </button>
      <button className="btn btn-icone btn-p" onClick={semana.proxima} aria-label="Próxima semana">
        <ChevronRight size={16} />
      </button>
      <strong style={{ minWidth: 130, textAlign: 'center' }}>{semana.rotulo}</strong>
    </div>
  );
}

export default function Agenda() {
  const config = useConfig();
  const semana = useSemana();
  const filtro = useMemo(() => [['data', '>=', semana.inicio], ['data', '<=', semana.fim]], [semana.inicio, semana.fim]);
  const agendamentos = useColecao('agendamentos', filtro);
  const bloqueios = useColecao('bloqueios');
  const [aberto, setAberto] = useState(null);
  const [novo, setNovo] = useState(null);
  const hoje = agoraNoFuso().data;
  const intervalo = config.intervaloMin || 30;

  // Dias exibidos: segunda a sábado, e domingo só se a clínica abrir.
  const dias = Array.from({ length: 7 }, (_, i) => somaDias(semana.inicio, i)).filter(
    (d) => diaDaSemana(d) !== 0 || (config.funcionamento[0] || []).length,
  );

  // Faixa de horas: do primeiro horário de abertura ao último de fechamento.
  const faixas = Object.values(config.funcionamento).flat();
  const minIni = faixas.length ? Math.min(...faixas.map(([i]) => paraMin(i))) : 8 * 60;
  const maxFim = faixas.length ? Math.max(...faixas.map(([, f]) => paraMin(f))) : 18 * 60;
  const linhas = [];
  for (let t = minIni; t < maxFim; t += intervalo) linhas.push(paraHora(t));

  const aberta = (data, hora) =>
    (config.funcionamento[diaDaSemana(data)] || []).some(([i, f]) => paraMin(hora) >= paraMin(i) && paraMin(hora) < paraMin(f));

  const visiveis = (agendamentos || []).filter((a) => a.status !== 'cancelado');
  const doDia = (d) => visiveis.filter((a) => a.data === d).length;

  return (
    <>
      <div className="cabecalho">
        <div>
          <h1>Agenda</h1>
          <p className="sub">
            {agendamentos ? `${visiveis.length} atendimentos na semana · ${doDia(hoje)} hoje` : 'Carregando…'}
          </p>
        </div>
        <div className="acoes">
          <NavSemana semana={semana} />
          <button className="btn btn-primario" onClick={() => setNovo({})}>
            <Plus size={16} /> Novo agendamento
          </button>
        </div>
      </div>

      <div className="vidro agenda-wrap">
        <div className="agenda" style={{ gridTemplateColumns: `64px repeat(${dias.length}, 1fr)`, gridTemplateRows: `auto repeat(${linhas.length}, 40px)` }}>
          <div style={{ gridRow: 1, gridColumn: 1 }} className="agenda-cab" />
          {dias.map((d, c) => (
            <div key={d} className={`agenda-cab ${d === hoje ? 'hoje' : ''}`} style={{ gridRow: 1, gridColumn: c + 2 }}>
              <strong>{DIAS_SEMANA_CURTO[diaDaSemana(d)]}</strong>
              <span>{d.slice(8)}/{d.slice(5, 7)}</span>
            </div>
          ))}

          {linhas.map((h, r) => (
            <div key={h} className="agenda-hora" style={{ gridRow: r + 2, gridColumn: 1 }}>
              {h.endsWith(':00') ? h : ''}
            </div>
          ))}

          {dias.map((d, c) =>
            linhas.map((h, r) => {
              const fechado = !aberta(d, h);
              const bloq = !fechado && bloqueios && bloqueado(bloqueios, d, h, intervalo);
              const classe = fechado ? 'fechado' : bloq ? 'bloqueado' : '';
              return (
                <div
                  key={`${d}${h}`}
                  className={`agenda-celula ${classe}`}
                  style={{ gridRow: r + 2, gridColumn: c + 2 }}
                  title={bloq ? 'Horário bloqueado' : fechado ? 'Fechado' : `Agendar ${h}`}
                  onClick={() => !fechado && !bloq && setNovo({ data: d, hora: h })}
                />
              );
            }),
          )}

          {visiveis.map((a) => {
            const c = dias.indexOf(a.data);
            const r = linhas.indexOf(a.hora);
            if (c < 0 || r < 0) return null;
            const span = Math.max(1, Math.round((a.duracaoMin || intervalo) / intervalo));
            const cor = STATUS[a.status]?.cor;
            return (
              <div
                key={a.id}
                className="agenda-evento"
                style={{ gridRow: `${r + 2} / span ${span}`, gridColumn: c + 2, borderLeftColor: cor, opacity: a.status === 'concluido' ? 0.7 : 1 }}
                onClick={() => setAberto(a)}
                title={`${a.hora} · ${a.petNome} (${a.tutorNome}) · ${a.servicoNome} · ${STATUS[a.status]?.nome}`}
              >
                <strong>
                  <IconeEspecie especie={a.petEspecie} size={13} /> {a.petNome}
                </strong>
                <span>
                  {a.hora} · {a.servicoNome}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: '0.8rem', color: 'var(--texto-2)' }}>
        {['agendado', 'confirmado', 'em_atendimento', 'concluido', 'faltou'].map((s) => (
          <span key={s} className="tag tag-ponto" style={{ color: STATUS[s].cor, background: 'transparent' }}>
            {STATUS[s].nome}
          </span>
        ))}
        <span className="tag" style={{ background: 'transparent' }}>▨ Bloqueado</span>
      </div>

      {aberto && <AgendamentoModal agendamento={aberto} aoFechar={() => setAberto(null)} />}
      {novo && <NovoAgendamentoModal inicial={novo} aoFechar={() => setNovo(null)} />}
    </>
  );
}
