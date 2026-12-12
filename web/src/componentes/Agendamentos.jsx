// Modais ligados a agendamentos: detalhes, novo/encaixe, remarcar e concluir atendimento.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, CalendarClock, CheckCircle2, PlayCircle, XCircle, UserX, Copy, ExternalLink } from 'lucide-react';
import { STATUS, ESPECIES } from '@shared/constantes.js';
import { horariosLivres, agoraNoFuso, formataData } from '@shared/horarios.js';
import Modal, { Campo } from './Modal.jsx';
import { dados } from '../dados/index.js';
import { useAviso, useColecao, useConfig, useUsuario } from '../contexto.jsx';
import { dataLonga, formataTelefone, gerarToken, linkWhatsApp, normalizaTelefone } from '../util.js';
import { IconeEspecie } from './Icones.jsx';

export function TagStatus({ status }) {
  const s = STATUS[status] || STATUS.agendado;
  return (
    <span className="tag tag-ponto" style={{ color: s.cor, background: `${s.cor}1a` }}>
      {s.nome}
    </span>
  );
}

// ---------- seletor de horário livre ----------
function SeletorHorario({ data, setData, hora, setHora, duracaoMin, ignorarId }) {
  const config = useConfig();
  const filtroDia = useMemo(() => [['data', '==', data]], [data]);
  const doDia = useColecao('agendamentos', filtroDia, { ativo: Boolean(data) });
  const bloqueios = useColecao('bloqueios');
  const livres = useMemo(() => {
    if (!data || !doDia || !bloqueios) return null;
    return horariosLivres({
      config,
      data,
      duracaoMin,
      agendamentos: doDia.filter((a) => a.id !== ignorarId),
      bloqueios,
      agora: agoraNoFuso(),
      ignorarAntecedencia: true,
    });
  }, [config, data, duracaoMin, doDia, bloqueios, ignorarId]);

  return (
    <>
      <Campo rotulo="Data">
        <input type="date" value={data} min={agoraNoFuso().data} onChange={(e) => (setData(e.target.value), setHora(''))} />
      </Campo>
      <div className="campo inteiro">
        Horários livres
        {!data && <span className="sub">Escolha uma data.</span>}
        {data && livres === null && <span className="sub">Carregando…</span>}
        {livres?.length === 0 && <div className="alerta">Nenhum horário livre nesse dia (fechado, lotado ou bloqueado).</div>}
        <div className="horarios-grade">
          {livres?.map((h) => (
            <button type="button" key={h} className={`horario-btn ${h === hora ? 'sel' : ''}`} onClick={() => setHora(h)}>
              {h}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

// ---------- novo agendamento / encaixe ----------
export function NovoAgendamentoModal({ inicial = {}, aoFechar }) {
  const config = useConfig();
  const avisar = useAviso();
  const tutores = useColecao('tutores');
  const pets = useColecao('pets');
  const [tutorId, setTutorId] = useState('');
  const [novoTutor, setNovoTutor] = useState(false);
  const [nt, setNt] = useState({ nome: '', telefone: '', petNome: '', especie: 'Cão' });
  const [petId, setPetId] = useState('');
  const [servicoId, setServicoId] = useState(config.servicos.find((s) => s.ativo !== false)?.id || '');
  const [data, setData] = useState(inicial.data || agoraNoFuso().data);
  const [hora, setHora] = useState(inicial.hora || '');
  const [encaixe, setEncaixe] = useState(false);
  const [horaLivre, setHoraLivre] = useState(inicial.hora || '');
  const [obs, setObs] = useState('');
  const [salvando, setSalvando] = useState(false);

  const servico = config.servicos.find((s) => s.id === servicoId);
  const petsDoTutor = (pets || []).filter((p) => p.tutorId === tutorId && p.ativo !== false);
  const horaFinal = encaixe ? horaLivre : hora;

  async function salvar() {
    setSalvando(true);
    try {
      let tutor = tutores.find((t) => t.id === tutorId);
      let pet = petsDoTutor.find((p) => p.id === petId);
      if (novoTutor) {
        const telefone = normalizaTelefone(nt.telefone);
        const tId = await dados.criar('tutores', { nome: nt.nome.trim(), telefone, email: '', endereco: '', observacoes: '', origem: 'painel' });
        tutor = { id: tId, nome: nt.nome.trim(), telefone };
        const pId = await dados.criar('pets', { tutorId: tId, nome: nt.petNome.trim(), especie: nt.especie, ativo: true, origem: 'painel' });
        pet = { id: pId, nome: nt.petNome.trim(), especie: nt.especie };
      }
      const ag = {
        tutorId: tutor.id,
        tutorNome: tutor.nome,
        tutorTelefone: tutor.telefone,
        petId: pet.id,
        petNome: pet.nome,
        petEspecie: pet.especie || '',
        servicoId: servico.id,
        servicoNome: servico.nome,
        duracaoMin: servico.duracaoMin,
        data,
        hora: horaFinal,
        status: 'agendado',
        origem: 'painel',
        encaixe,
        observacoes: obs,
        resumo: '',
        resumoEnviado: false,
        tokenPublico: gerarToken(),
        lembretesEnviados: {},
      };
      if (encaixe) await dados.criar('agendamentos', { ...ag, slots: [] });
      else await dados.reservar(ag, config.intervaloMin);
      avisar(`Agendado: ${pet.nome} em ${formataData(data)} às ${horaFinal}`);
      aoFechar();
    } catch (e) {
      avisar(e.message, 'erro');
    } finally {
      setSalvando(false);
    }
  }

  const tutorOk = novoTutor ? nt.nome.trim() && normalizaTelefone(nt.telefone).length >= 12 && nt.petNome.trim() : tutorId && petId;
  const pronto = tutorOk && servico && data && horaFinal;

  return (
    <Modal
      titulo="Novo agendamento"
      subtitulo="Para encaixes e agendamentos feitos pela equipe. Os tutores agendam pelo WhatsApp."
      aoFechar={aoFechar}
      largo
      rodape={
        <>
          <button className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn btn-primario" disabled={!pronto || salvando} onClick={salvar}>
            {salvando ? 'Salvando…' : 'Agendar'}
          </button>
        </>
      }
    >
      <div className="grade-form">
        {!novoTutor ? (
          <>
            <Campo rotulo="Tutor">
              <select value={tutorId} onChange={(e) => (setTutorId(e.target.value), setPetId(''))}>
                <option value="">Selecione…</option>
                {(tutores || [])
                  .slice()
                  .sort((a, b) => a.nome.localeCompare(b.nome))
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nome} · {formataTelefone(t.telefone)}
                    </option>
                  ))}
              </select>
            </Campo>
            <Campo rotulo="Pet">
              <select value={petId} onChange={(e) => setPetId(e.target.value)} disabled={!tutorId}>
                <option value="">Selecione…</option>
                {petsDoTutor.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome} ({p.especie})
                  </option>
                ))}
              </select>
            </Campo>
          </>
        ) : (
          <>
            <Campo rotulo="Nome do tutor">
              <input value={nt.nome} onChange={(e) => setNt({ ...nt, nome: e.target.value })} />
            </Campo>
            <Campo rotulo="WhatsApp (com DDD)">
              <input value={nt.telefone} placeholder="(17) 99999-0000" onChange={(e) => setNt({ ...nt, telefone: e.target.value })} />
            </Campo>
            <Campo rotulo="Nome do pet">
              <input value={nt.petNome} onChange={(e) => setNt({ ...nt, petNome: e.target.value })} />
            </Campo>
            <Campo rotulo="Espécie">
              <select value={nt.especie} onChange={(e) => setNt({ ...nt, especie: e.target.value })}>
                {ESPECIES.map((e) => (
                  <option key={e}>{e}</option>
                ))}
              </select>
            </Campo>
          </>
        )}
        <div className="inteiro">
          <button type="button" className="btn btn-fantasma btn-p" onClick={() => setNovoTutor(!novoTutor)}>
            {novoTutor ? '← Escolher tutor já cadastrado' : '+ Tutor novo (cadastro rápido)'}
          </button>
        </div>
        <Campo rotulo="Serviço">
          <select value={servicoId} onChange={(e) => (setServicoId(e.target.value), setHora(''))}>
            {config.servicos
              .filter((s) => s.ativo !== false)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome} ({s.duracaoMin} min)
                </option>
              ))}
          </select>
        </Campo>
        <label className="campo campo-check" style={{ alignSelf: 'end' }}>
          <input type="checkbox" checked={encaixe} onChange={(e) => setEncaixe(e.target.checked)} />
          Encaixe fora da grade (emergência)
        </label>
        {encaixe ? (
          <>
            <Campo rotulo="Data">
              <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
            </Campo>
            <Campo rotulo="Horário">
              <input type="time" value={horaLivre} onChange={(e) => setHoraLivre(e.target.value)} />
            </Campo>
            <div className="alerta inteiro">O encaixe ignora a checagem de horário livre e pode coincidir com outro atendimento. O chatbot deixa de oferecer esse horário.</div>
          </>
        ) : (
          servico && <SeletorHorario data={data} setData={setData} hora={hora} setHora={setHora} duracaoMin={servico.duracaoMin} />
        )}
        <Campo rotulo="Observações" inteiro>
          <textarea value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Queixa, recados para a doutora…" />
        </Campo>
      </div>
    </Modal>
  );
}

// ---------- remarcar ----------
export function RemarcarModal({ agendamento, aoFechar }) {
  const config = useConfig();
  const avisar = useAviso();
  const [data, setData] = useState(agendamento.data);
  const [hora, setHora] = useState('');
  async function salvar() {
    try {
      await dados.remarcar(agendamento.id, data, hora, config.intervaloMin);
      avisar(`Remarcado para ${formataData(data)} às ${hora}`);
      aoFechar(true);
    } catch (e) {
      avisar(e.message, 'erro');
    }
  }
  return (
    <Modal
      titulo={`Remarcar ${agendamento.petNome}`}
      subtitulo={`Atual: ${formataData(agendamento.data)} às ${agendamento.hora} · ${agendamento.servicoNome}`}
      aoFechar={() => aoFechar(false)}
      rodape={
        <>
          <button className="btn" onClick={() => aoFechar(false)}>Voltar</button>
          <button className="btn btn-primario" disabled={!hora} onClick={salvar}>Remarcar</button>
        </>
      }
    >
      <div className="grade-form">
        <SeletorHorario data={data} setData={setData} hora={hora} setHora={setHora} duracaoMin={agendamento.duracaoMin} ignorarId={agendamento.id} />
      </div>
      <p className="sub" style={{ marginTop: 14, color: 'var(--texto-2)', fontSize: '0.85rem' }}>
        Avise o tutor pelo WhatsApp depois de remarcar. Os lembretes automáticos são refeitos para a nova data.
      </p>
    </Modal>
  );
}

// ---------- concluir atendimento ----------
export function ConcluirModal({ agendamento, aoFechar }) {
  const usuario = useUsuario();
  const avisar = useAviso();
  const ehDoutora = usuario.papel === 'doutora';
  const [f, setF] = useState({ resumo: agendamento.resumo || '', orientacoes: agendamento.orientacoes || '', retornoSugerido: agendamento.retornoSugerido || '' });
  const [comProntuario, setComProntuario] = useState(ehDoutora);
  const [p, setP] = useState({ peso: '', temperatura: '', anamnese: '', exameFisico: '', diagnostico: '', tratamento: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setPr = (k) => (e) => setP({ ...p, [k]: e.target.value });

  async function salvar() {
    try {
      await dados.atualizar('agendamentos', agendamento.id, {
        status: 'concluido',
        ...f,
        profissionalNome: ehDoutora ? usuario.nome : agendamento.profissionalNome || '',
        resumoEnviado: false,
        tokenPublico: agendamento.tokenPublico || gerarToken(),
        concluidoEm: new Date().toISOString(),
      });
      if (comProntuario && ehDoutora) {
        await dados.criar('prontuarios', {
          ...p,
          petId: agendamento.petId,
          tutorId: agendamento.tutorId,
          agendamentoId: agendamento.id,
          data: agendamento.data,
          observacoes: '',
          autorUid: usuario.uid,
          autorNome: usuario.nome,
        });
        if (p.peso) await dados.atualizar('pets', agendamento.petId, { peso: p.peso });
      }
      avisar('Atendimento concluído. O resumo vai para o WhatsApp do tutor em alguns minutos.');
      aoFechar(true);
    } catch (e) {
      avisar(e.message, 'erro');
    }
  }

  return (
    <Modal
      titulo={`Concluir atendimento · ${agendamento.petNome}`}
      subtitulo="O resumo e as orientações vão para o tutor pelo WhatsApp, com um link para a página do atendimento."
      aoFechar={() => aoFechar(false)}
      largo
      rodape={
        <>
          <button className="btn" onClick={() => aoFechar(false)}>Voltar</button>
          <button className="btn btn-verde" disabled={!f.resumo.trim()} onClick={salvar}>
            <CheckCircle2 size={16} /> Concluir e enviar resumo
          </button>
        </>
      }
    >
      <div className="grade-form">
        <Campo rotulo="Resumo para o tutor *" inteiro>
          <textarea value={f.resumo} onChange={set('resumo')} placeholder="Ex.: O Rex está com uma otite leve no ouvido esquerdo…" />
        </Campo>
        <Campo rotulo="Orientações e medicação" inteiro>
          <textarea value={f.orientacoes} onChange={set('orientacoes')} placeholder="Ex.: Pingar 4 gotas do otológico 2x ao dia por 7 dias." />
        </Campo>
        <Campo rotulo="Retorno sugerido">
          <input type="date" value={f.retornoSugerido} onChange={set('retornoSugerido')} />
        </Campo>
      </div>
      {ehDoutora && (
        <>
          <label className="campo campo-check" style={{ margin: '18px 0 10px' }}>
            <input type="checkbox" checked={comProntuario} onChange={(e) => setComProntuario(e.target.checked)} />
            Registrar também no prontuário (interno, o tutor não vê)
          </label>
          {comProntuario && (
            <div className="grade-form">
              <Campo rotulo="Peso (kg)">
                <input value={p.peso} onChange={setPr('peso')} inputMode="decimal" />
              </Campo>
              <Campo rotulo="Temperatura (°C)">
                <input value={p.temperatura} onChange={setPr('temperatura')} inputMode="decimal" />
              </Campo>
              <Campo rotulo="Anamnese" inteiro>
                <textarea value={p.anamnese} onChange={setPr('anamnese')} />
              </Campo>
              <Campo rotulo="Exame físico" inteiro>
                <textarea value={p.exameFisico} onChange={setPr('exameFisico')} />
              </Campo>
              <Campo rotulo="Diagnóstico" inteiro>
                <textarea value={p.diagnostico} onChange={setPr('diagnostico')} />
              </Campo>
              <Campo rotulo="Tratamento / prescrição" inteiro>
                <textarea value={p.tratamento} onChange={setPr('tratamento')} />
              </Campo>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

// ---------- detalhes do agendamento ----------
export function AgendamentoModal({ agendamento: a, aoFechar }) {
  const avisar = useAviso();
  const [modal, setModal] = useState(null);
  const [obs, setObs] = useState(a.observacoes || '');

  if (modal === 'remarcar') return <RemarcarModal agendamento={a} aoFechar={(ok) => (ok ? aoFechar() : setModal(null))} />;
  if (modal === 'concluir') return <ConcluirModal agendamento={a} aoFechar={(ok) => (ok ? aoFechar() : setModal(null))} />;

  const mudar = async (status, msg) => {
    await dados.atualizar('agendamentos', a.id, { status });
    avisar(msg);
    aoFechar();
  };
  const cancelar = async () => {
    if (!window.confirm(`Cancelar o agendamento de ${a.petNome}? O horário volta a ficar livre.`)) return;
    await dados.cancelar(a.id, 'Cancelado pela clínica');
    avisar('Agendamento cancelado');
    aoFechar();
  };
  const ativo = ['agendado', 'confirmado', 'em_atendimento'].includes(a.status);
  const linkResumo = `${window.location.origin}/a/${a.tokenPublico}`;
  const msgWhats = `Olá, ${a.tutorNome.split(' ')[0]}! Aqui é da clínica Patas e Focinhos, sobre o atendimento do(a) ${a.petNome} em ${formataData(a.data)} às ${a.hora}.`;

  return (
    <Modal
      titulo={<><IconeEspecie especie={a.petEspecie} size={20} /> {a.petNome} · {a.servicoNome}</>}
      subtitulo={`${dataLonga(a.data)} às ${a.hora} · ${a.duracaoMin} min`}
      aoFechar={aoFechar}
      largo
      rodape={
        <>
          {ativo && (
            <button className="btn btn-perigo" onClick={cancelar}>
              <XCircle size={16} /> Cancelar
            </button>
          )}
          {ativo && (
            <button className="btn" onClick={() => setModal('remarcar')}>
              <CalendarClock size={16} /> Remarcar
            </button>
          )}
          {a.status === 'agendado' && (
            <button className="btn" onClick={() => mudar('confirmado', 'Presença confirmada')}>
              <CheckCircle2 size={16} /> Confirmar presença
            </button>
          )}
          {['agendado', 'confirmado'].includes(a.status) && (
            <button className="btn" onClick={() => mudar('faltou', 'Marcado como falta')}>
              <UserX size={16} /> Faltou
            </button>
          )}
          {['agendado', 'confirmado'].includes(a.status) && (
            <button className="btn btn-primario" onClick={() => mudar('em_atendimento', 'Atendimento iniciado')}>
              <PlayCircle size={16} /> Iniciar atendimento
            </button>
          )}
          {a.status === 'em_atendimento' && (
            <button className="btn btn-verde" onClick={() => setModal('concluir')}>
              <CheckCircle2 size={16} /> Concluir atendimento
            </button>
          )}
          {a.status === 'concluido' && (
            <button className="btn" onClick={() => setModal('concluir')}>
              Editar resumo
            </button>
          )}
        </>
      }
    >
      <div style={{ display: 'flex', gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
        <TagStatus status={a.status} />
        <span className="tag">{a.origem === 'chatbot' ? 'Agendado pelo WhatsApp' : 'Agendado pela equipe'}</span>
        {a.encaixe && <span className="tag">Encaixe</span>}
      </div>
      <div className="info-grade">
        <div className="info">
          <small>Pet</small>
          <p>
            <Link to={`/pets/${a.petId}`} onClick={aoFechar}>
              {a.petNome}
            </Link>{' '}
            · {a.petEspecie}
          </p>
        </div>
        <div className="info">
          <small>Tutor</small>
          <p>
            <Link to={`/tutores/${a.tutorId}`} onClick={aoFechar}>
              {a.tutorNome}
            </Link>
          </p>
        </div>
        <div className="info">
          <small>WhatsApp</small>
          <p>{formataTelefone(a.tutorTelefone)}</p>
        </div>
      </div>
      <div style={{ marginTop: 16 }}>
        <a className="btn btn-verde btn-p" href={linkWhatsApp(a.tutorTelefone, msgWhats)} target="_blank" rel="noreferrer">
          <MessageCircle size={15} /> Falar com o tutor no WhatsApp
        </a>
      </div>

      <div className="campo" style={{ marginTop: 18 }}>
        Observações internas
        <textarea value={obs} onChange={(e) => setObs(e.target.value)} />
        {obs !== (a.observacoes || '') && (
          <button
            className="btn btn-p"
            style={{ alignSelf: 'flex-start' }}
            onClick={async () => {
              await dados.atualizar('agendamentos', a.id, { observacoes: obs });
              avisar('Observações salvas');
            }}
          >
            Salvar observações
          </button>
        )}
      </div>

      {a.status === 'concluido' && (
        <div className="registro" style={{ marginTop: 18 }}>
          <div className="registro-topo">
            <strong>Resumo enviado ao tutor</strong>
            <small>{a.resumoEnviado ? '✓ enviado pelo WhatsApp' : 'aguardando envio'}</small>
          </div>
          <p className="texto-longo">{a.resumo}</p>
          {a.orientacoes && (
            <p className="texto-longo" style={{ marginTop: 8 }}>
              <strong>Orientações:</strong> {a.orientacoes}
            </p>
          )}
          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <button className="btn btn-p" onClick={() => navigator.clipboard?.writeText(linkResumo).then(() => avisar('Link copiado'))}>
              <Copy size={14} /> Copiar link do tutor
            </button>
            <a className="btn btn-p" href={`/a/${a.tokenPublico}`} target="_blank" rel="noreferrer">
              <ExternalLink size={14} /> Ver página do tutor
            </a>
          </div>
        </div>
      )}
    </Modal>
  );
}
