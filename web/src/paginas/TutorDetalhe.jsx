import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MessageCircle, Pencil, Plus } from 'lucide-react';
import { formataData } from '@shared/horarios.js';
import { useColecao, useDocumento } from '../contexto.jsx';
import { PetModal, TutorModal } from '../componentes/Formularios.jsx';
import { AgendamentoModal, TagStatus } from '../componentes/Agendamentos.jsx';
import { formataTelefone, idade, iniciais, linkWhatsApp, ordenaAgendamentos } from '../util.js';
import { IconeEspecie } from '../componentes/Icones.jsx';

export default function TutorDetalhe() {
  const { id } = useParams();
  const tutor = useDocumento('tutores', id);
  const filtroTutor = useMemo(() => [['tutorId', '==', id]], [id]);
  const pets = useColecao('pets', filtroTutor);
  const agendamentos = useColecao('agendamentos', filtroTutor);
  const [modal, setModal] = useState(null);
  const [aberto, setAberto] = useState(null);

  if (tutor === undefined) return <div className="carregando">Carregando…</div>;
  if (!tutor) return <div className="vazio">Tutor não encontrado.</div>;

  const ativos = (pets || []).filter((p) => p.ativo !== false);
  const historico = ordenaAgendamentos(agendamentos || []).reverse();

  return (
    <>
      <div className="cabecalho">
        <Link to="/tutores" className="btn btn-fantasma btn-p">
          <ArrowLeft size={16} /> Tutores
        </Link>
      </div>

      <div className="vidro painel">
        <div className="perfil-topo">
          <div className="avatar" style={{ width: 56, height: 56, fontSize: '1.1rem' }}>
            {iniciais(tutor.nome)}
          </div>
          <div>
            <h1>{tutor.nome}</h1>
            <p className="sub" style={{ color: 'var(--texto-2)' }}>
              {formataTelefone(tutor.telefone)} · cadastrado pelo {tutor.origem === 'chatbot' ? 'WhatsApp' : 'painel'}
            </p>
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
            <a className="btn btn-verde" href={linkWhatsApp(tutor.telefone)} target="_blank" rel="noreferrer">
              <MessageCircle size={16} /> WhatsApp
            </a>
            <button className="btn" onClick={() => setModal('tutor')}>
              <Pencil size={15} /> Editar
            </button>
          </div>
        </div>
        <div className="info-grade" style={{ marginTop: 20 }}>
          <div className="info">
            <small>E-mail</small>
            <p>{tutor.email || '—'}</p>
          </div>
          <div className="info">
            <small>CPF</small>
            <p>{tutor.cpf || '—'}</p>
          </div>
          <div className="info">
            <small>Endereço</small>
            <p>{tutor.endereco || '—'}</p>
          </div>
          <div className="info">
            <small>Observações</small>
            <p>{tutor.observacoes || '—'}</p>
          </div>
        </div>
      </div>

      <div className="cabecalho">
        <h2>Pets</h2>
        <div className="acoes">
          <button className="btn btn-p" onClick={() => setModal('pet')}>
            <Plus size={15} /> Novo pet
          </button>
        </div>
      </div>
      <div className="lista-cards">
        {ativos.map((p) => (
          <Link key={p.id} to={`/pets/${p.id}`} className="vidro painel" style={{ color: 'inherit', display: 'flex', gap: 14, alignItems: 'center' }}>
            <div className="pet-avatar"><IconeEspecie especie={p.especie} size={22} /></div>
            <div>
              <h3>{p.nome}</h3>
              <p style={{ color: 'var(--texto-2)', fontSize: '0.86rem' }}>
                {[p.raca || p.especie, p.sexo, idade(p.nascimento) !== '—' && idade(p.nascimento)].filter(Boolean).join(' · ')}
              </p>
              {p.alergias && <span className="tag" style={{ color: 'var(--vermelho)', marginTop: 6 }}>Alergia: {p.alergias}</span>}
            </div>
          </Link>
        ))}
        {pets && ativos.length === 0 && <div className="vazio">Nenhum pet cadastrado.</div>}
      </div>

      <div className="vidro painel">
        <h2 style={{ marginBottom: 6 }}>Histórico de agendamentos</h2>
        {historico.length === 0 ? (
          <div className="vazio">Nenhum agendamento.</div>
        ) : (
          <table className="tabela">
            <tbody>
              {historico.map((a) => (
                <tr key={a.id} className="clicavel" onClick={() => setAberto(a)}>
                  <td>
                    {formataData(a.data)} · {a.hora}
                  </td>
                  <td>
                    <IconeEspecie especie={a.petEspecie} /> {a.petNome}
                  </td>
                  <td>{a.servicoNome}</td>
                  <td>
                    <TagStatus status={a.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modal === 'tutor' && <TutorModal tutor={tutor} aoFechar={() => setModal(null)} />}
      {modal === 'pet' && <PetModal tutorId={tutor.id} aoFechar={() => setModal(null)} />}
      {aberto && <AgendamentoModal agendamento={aberto} aoFechar={() => setAberto(null)} />}
    </>
  );
}
