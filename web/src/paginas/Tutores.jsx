import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { useColecao } from '../contexto.jsx';
import { TutorModal } from '../componentes/Formularios.jsx';
import { formataTelefone } from '../util.js';
import { IconeEspecie } from '../componentes/Icones.jsx';

const semAcento = (s = '') => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function Tutores() {
  const tutores = useColecao('tutores');
  const pets = useColecao('pets');
  const [busca, setBusca] = useState('');
  const [novo, setNovo] = useState(false);
  const navegar = useNavigate();

  const petsDe = (id) => (pets || []).filter((p) => p.tutorId === id && p.ativo !== false);
  const termo = semAcento(busca.trim());
  const digitos = busca.replace(/\D/g, '');
  const lista = (tutores || [])
    .filter((t) => {
      if (!termo) return true;
      if (semAcento(t.nome).includes(termo)) return true;
      if (digitos.length >= 3 && t.telefone?.includes(digitos)) return true;
      return petsDe(t.id).some((p) => semAcento(p.nome).includes(termo));
    })
    .sort((a, b) => a.nome.localeCompare(b.nome));

  return (
    <>
      <div className="cabecalho">
        <div>
          <h1>Tutores e pets</h1>
          <p className="sub">{tutores ? `${tutores.length} tutores · ${(pets || []).filter((p) => p.ativo !== false).length} pets` : 'Carregando…'}</p>
        </div>
        <div className="acoes">
          <div className="busca">
            <Search size={16} />
            <input className="input" placeholder="Buscar tutor, pet ou telefone" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          <button className="btn btn-primario" onClick={() => setNovo(true)}>
            <Plus size={16} /> Novo tutor
          </button>
        </div>
      </div>

      <div className="vidro painel">
        {tutores === null ? (
          <div className="carregando">Carregando…</div>
        ) : lista.length === 0 ? (
          <div className="vazio">Nenhum tutor encontrado.</div>
        ) : (
          <table className="tabela">
            <thead>
              <tr>
                <th>Tutor</th>
                <th>WhatsApp</th>
                <th>Pets</th>
                <th>Cadastro</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((t) => (
                <tr key={t.id} className="clicavel" onClick={() => navegar(`/tutores/${t.id}`)}>
                  <td>
                    <strong>{t.nome}</strong>
                  </td>
                  <td>{formataTelefone(t.telefone)}</td>
                  <td>
                    {petsDe(t.id).length
                      ? petsDe(t.id).map((p) => (
                          <span key={p.id} className="pet-nome">
                            <IconeEspecie especie={p.especie} /> {p.nome}
                          </span>
                        ))
                      : '—'}
                  </td>
                  <td>
                    <span className="tag">{t.origem === 'chatbot' ? 'WhatsApp' : 'Painel'}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {novo && <TutorModal aoFechar={() => setNovo(false)} aoSalvar={(id) => navegar(`/tutores/${id}`)} />}
    </>
  );
}
