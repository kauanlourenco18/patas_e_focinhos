import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Plus, Printer, FileText } from 'lucide-react';
import { formataData, agoraNoFuso } from '@shared/horarios.js';
import { useAviso, useColecao, useDocumento, useUsuario } from '../contexto.jsx';
import { dados } from '../dados/index.js';
import Modal, { Campo } from '../componentes/Modal.jsx';
import { PetModal } from '../componentes/Formularios.jsx';
import { AgendamentoModal, TagStatus } from '../componentes/Agendamentos.jsx';
import { dataCurta, formataTelefone, idade, ordenaAgendamentos } from '../util.js';
import { IconeEspecie } from '../componentes/Icones.jsx';

export const TIPOS_DOCUMENTO = {
  receita: { nome: 'Receita', modelo: 'USO VETERINÁRIO\n\n1. Medicamento ______ — dose ______ — via ______\n   Tomar/aplicar de ___ em ___ horas por ___ dias.\n\n' },
  atestado: { nome: 'Atestado de saúde', modelo: 'Atesto, para os devidos fins, que examinei o animal acima identificado e que o mesmo encontra-se clinicamente saudável, sem sinais de doenças infectocontagiosas, estando apto para ______.\n' },
  vacinacao: { nome: 'Atestado de vacinação', modelo: 'Atesto que o animal acima identificado foi vacinado nesta data com:\n\nVacina: ______  Lote: ______  Fabricante: ______\nPróxima dose: ___/___/______\n' },
  termo: { nome: 'Termo de consentimento', modelo: 'Eu, tutor(a) responsável pelo animal acima identificado, autorizo a realização do procedimento ______, estando ciente dos riscos envolvidos, conforme explicado pela médica veterinária.\n' },
  outro: { nome: 'Outro documento', modelo: '' },
};

function ProntuarioModal({ pet, aoFechar }) {
  const usuario = useUsuario();
  const avisar = useAviso();
  const [f, setF] = useState({ data: agoraNoFuso().data, peso: pet.peso || '', temperatura: '', anamnese: '', exameFisico: '', diagnostico: '', tratamento: '', observacoes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function salvar() {
    await dados.criar('prontuarios', { ...f, petId: pet.id, tutorId: pet.tutorId, agendamentoId: null, autorUid: usuario.uid, autorNome: usuario.nome });
    if (f.peso && f.peso !== pet.peso) await dados.atualizar('pets', pet.id, { peso: f.peso });
    avisar('Registro adicionado ao prontuário');
    aoFechar();
  }
  return (
    <Modal
      titulo={`Novo registro · ${pet.nome}`}
      aoFechar={aoFechar}
      largo
      rodape={
        <>
          <button className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn btn-primario" onClick={salvar} disabled={!(f.anamnese || f.diagnostico || f.tratamento || f.observacoes)}>
            Salvar registro
          </button>
        </>
      }
    >
      <div className="grade-form">
        <Campo rotulo="Data">
          <input type="date" value={f.data} onChange={set('data')} />
        </Campo>
        <Campo rotulo="Peso (kg)">
          <input value={f.peso} onChange={set('peso')} inputMode="decimal" />
        </Campo>
        <Campo rotulo="Temperatura (°C)">
          <input value={f.temperatura} onChange={set('temperatura')} inputMode="decimal" />
        </Campo>
        <Campo rotulo="Anamnese" inteiro>
          <textarea value={f.anamnese} onChange={set('anamnese')} />
        </Campo>
        <Campo rotulo="Exame físico" inteiro>
          <textarea value={f.exameFisico} onChange={set('exameFisico')} />
        </Campo>
        <Campo rotulo="Diagnóstico" inteiro>
          <textarea value={f.diagnostico} onChange={set('diagnostico')} />
        </Campo>
        <Campo rotulo="Tratamento / prescrição" inteiro>
          <textarea value={f.tratamento} onChange={set('tratamento')} />
        </Campo>
        <Campo rotulo="Observações" inteiro>
          <textarea value={f.observacoes} onChange={set('observacoes')} />
        </Campo>
      </div>
    </Modal>
  );
}

function DocumentoModal({ pet, aoFechar }) {
  const usuario = useUsuario();
  const avisar = useAviso();
  const [tipo, setTipo] = useState('receita');
  const [conteudo, setConteudo] = useState(TIPOS_DOCUMENTO.receita.modelo);
  async function salvar() {
    const id = await dados.criar('documentos', {
      tipo,
      titulo: TIPOS_DOCUMENTO[tipo].nome,
      conteudo,
      data: agoraNoFuso().data,
      petId: pet.id,
      tutorId: pet.tutorId,
      autorUid: usuario.uid,
      autorNome: usuario.nome,
      autorCrmv: usuario.crmv || '',
    });
    avisar('Documento emitido');
    aoFechar();
    window.open(`/documentos/${id}/imprimir`, '_blank');
  }
  return (
    <Modal
      titulo={`Emitir documento · ${pet.nome}`}
      aoFechar={aoFechar}
      largo
      rodape={
        <>
          <button className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn btn-primario" onClick={salvar} disabled={!conteudo.trim()}>
            <Printer size={16} /> Salvar e imprimir
          </button>
        </>
      }
    >
      <div className="grade-form">
        <Campo rotulo="Tipo">
          <select
            value={tipo}
            onChange={(e) => {
              setTipo(e.target.value);
              setConteudo(TIPOS_DOCUMENTO[e.target.value].modelo);
            }}
          >
            {Object.entries(TIPOS_DOCUMENTO).map(([k, v]) => (
              <option key={k} value={k}>
                {v.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Conteúdo" inteiro>
          <textarea value={conteudo} onChange={(e) => setConteudo(e.target.value)} style={{ minHeight: 240, fontFamily: 'inherit' }} />
        </Campo>
      </div>
      <p style={{ fontSize: '0.8rem', color: 'var(--texto-3)', marginTop: 10 }}>
        Os dados do pet, do tutor e da clínica entram automaticamente no cabeçalho do documento.
      </p>
    </Modal>
  );
}

export default function PetDetalhe() {
  const { id } = useParams();
  const usuario = useUsuario();
  const pet = useDocumento('pets', id);
  const tutor = useDocumento('tutores', pet?.tutorId);
  const filtroPet = useMemo(() => [['petId', '==', id]], [id]);
  const prontuarios = useColecao('prontuarios', filtroPet);
  const documentos = useColecao('documentos', filtroPet);
  const agendamentos = useColecao('agendamentos', filtroPet);
  const [aba, setAba] = useState('prontuario');
  const [modal, setModal] = useState(null);
  const [aberto, setAberto] = useState(null);
  const ehDoutora = usuario.papel === 'doutora';

  if (pet === undefined) return <div className="carregando">Carregando…</div>;
  if (!pet) return <div className="vazio">Pet não encontrado.</div>;

  const registros = [...(prontuarios || [])].sort((a, b) => (b.data + (b.criadoEm || '')).localeCompare(a.data + (a.criadoEm || '')));
  const docs = [...(documentos || [])].sort((a, b) => (b.criadoEm || '').localeCompare(a.criadoEm || ''));
  const historico = ordenaAgendamentos(agendamentos || []).reverse();

  return (
    <>
      <div className="cabecalho">
        <Link to={tutor ? `/tutores/${tutor.id}` : '/tutores'} className="btn btn-fantasma btn-p">
          <ArrowLeft size={16} /> {tutor ? tutor.nome : 'Tutores'}
        </Link>
      </div>

      <div className="vidro painel">
        <div className="perfil-topo">
          <div className="pet-avatar"><IconeEspecie especie={pet.especie} size={28} /></div>
          <div>
            <h1>{pet.nome}</h1>
            <p className="sub" style={{ color: 'var(--texto-2)' }}>
              {[pet.especie, pet.raca, pet.sexo].filter(Boolean).join(' · ')}
              {tutor && ` · tutor: ${tutor.nome} (${formataTelefone(tutor.telefone)})`}
            </p>
          </div>
          <button className="btn" style={{ marginLeft: 'auto' }} onClick={() => setModal('pet')}>
            <Pencil size={15} /> Editar
          </button>
        </div>
        {pet.alergias && (
          <div className="alerta alerta-vermelho" style={{ marginTop: 16 }}>
            <strong>Alergias:</strong> {pet.alergias}
          </div>
        )}
        <div className="info-grade" style={{ marginTop: 18 }}>
          <div className="info"><small>Idade</small><p>{idade(pet.nascimento)}</p></div>
          <div className="info"><small>Nascimento</small><p>{dataCurta(pet.nascimento)}</p></div>
          <div className="info"><small>Peso</small><p>{pet.peso ? `${pet.peso} kg` : '—'}</p></div>
          <div className="info"><small>Castrado</small><p>{pet.castrado ? 'Sim' : 'Não'}</p></div>
          <div className="info"><small>Pelagem</small><p>{pet.pelagem || '—'}</p></div>
          <div className="info"><small>Microchip</small><p>{pet.microchip || '—'}</p></div>
          <div className="info" style={{ gridColumn: '1 / -1' }}><small>Observações</small><p>{pet.observacoes || '—'}</p></div>
        </div>
      </div>

      <div className="cabecalho">
        <div className="abas">
          {[['prontuario', `Prontuário (${registros.length})`], ['documentos', `Documentos (${docs.length})`], ['historico', `Agendamentos (${historico.length})`]].map(([k, v]) => (
            <button key={k} className={`aba ${aba === k ? 'ativa' : ''}`} onClick={() => setAba(k)}>
              {v}
            </button>
          ))}
        </div>
        <div className="acoes">
          {aba === 'prontuario' && ehDoutora && (
            <button className="btn btn-primario btn-p" onClick={() => setModal('prontuario')}>
              <Plus size={15} /> Novo registro
            </button>
          )}
          {aba === 'documentos' && ehDoutora && (
            <button className="btn btn-primario btn-p" onClick={() => setModal('documento')}>
              <FileText size={15} /> Emitir documento
            </button>
          )}
        </div>
      </div>

      {aba === 'prontuario' && (
        <div className="linha-tempo">
          {registros.length === 0 && <div className="vidro painel vazio">Nenhum registro no prontuário.</div>}
          {registros.map((r) => (
            <div key={r.id} className="registro vidro">
              <div className="registro-topo">
                <strong>{formataData(r.data)}</strong>
                <small>{r.autorNome}</small>
                {r.peso && <span className="tag">{r.peso} kg</span>}
                {r.temperatura && <span className="tag">{r.temperatura} °C</span>}
              </div>
              <dl>
                {[['Anamnese', r.anamnese], ['Exame físico', r.exameFisico], ['Diagnóstico', r.diagnostico], ['Tratamento', r.tratamento], ['Observações', r.observacoes]]
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k} style={{ display: 'contents' }}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
              </dl>
            </div>
          ))}
        </div>
      )}

      {aba === 'documentos' && (
        <div className="vidro painel">
          {docs.length === 0 ? (
            <div className="vazio">Nenhum documento emitido.</div>
          ) : (
            <table className="tabela">
              <tbody>
                {docs.map((d) => (
                  <tr key={d.id}>
                    <td>{dataCurta(d.data)}</td>
                    <td><strong>{d.titulo}</strong></td>
                    <td>{d.autorNome}</td>
                    <td style={{ textAlign: 'right' }}>
                      <a className="btn btn-p" href={`/documentos/${d.id}/imprimir`} target="_blank" rel="noreferrer">
                        <Printer size={14} /> Imprimir
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {aba === 'historico' && (
        <div className="vidro painel">
          {historico.length === 0 ? (
            <div className="vazio">Nenhum agendamento.</div>
          ) : (
            <table className="tabela">
              <tbody>
                {historico.map((a) => (
                  <tr key={a.id} className="clicavel" onClick={() => setAberto(a)}>
                    <td>{formataData(a.data)} · {a.hora}</td>
                    <td>{a.servicoNome}</td>
                    <td style={{ color: 'var(--texto-2)' }}>{(a.resumo || '').slice(0, 80)}</td>
                    <td><TagStatus status={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {modal === 'pet' && <PetModal pet={pet} aoFechar={() => setModal(null)} />}
      {modal === 'prontuario' && <ProntuarioModal pet={pet} aoFechar={() => setModal(null)} />}
      {modal === 'documento' && <DocumentoModal pet={pet} aoFechar={() => setModal(null)} />}
      {aberto && <AgendamentoModal agendamento={aberto} aoFechar={() => setAberto(null)} />}
    </>
  );
}
