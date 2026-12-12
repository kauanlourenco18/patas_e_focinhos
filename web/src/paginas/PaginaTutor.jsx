// Página pública que o tutor abre pelo link do WhatsApp depois do atendimento.
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { MapPin, Phone, CalendarCheck } from 'lucide-react';
import { dados } from '../dados/index.js';
import { dataLonga } from '../util.js';
import { Pata, IconeEspecie } from '../componentes/Icones.jsx';

export default function PaginaTutor() {
  const { token } = useParams();
  const [info, setInfo] = useState(undefined);

  useEffect(() => {
    dados
      .atendimentoPublico(token)
      .then(setInfo)
      .catch(() => setInfo(null));
  }, [token]);

  if (info === undefined) return <div className="tutor-pagina carregando">Carregando…</div>;
  if (!info) {
    return (
      <div className="tutor-pagina">
        <div className="vidro painel vazio">
          <h2>Link inválido ou expirado</h2>
          <p style={{ marginTop: 8 }}>Fale com a clínica pelo WhatsApp para receber o resumo do atendimento.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="tutor-pagina">
      <div className="marca">
        <div className="marca-icone"><Pata /></div>
        <div>
          <strong>{info.clinica.nome}</strong>
          <span>Resumo do atendimento</span>
        </div>
      </div>

      <div className="vidro painel">
        <div className="perfil-topo">
          <div className="pet-avatar"><IconeEspecie especie={info.pet.especie} size={28} /></div>
          <div>
            <h1>{info.pet.nome}</h1>
            <p style={{ color: 'var(--texto-2)' }}>
              {info.servico} · {dataLonga(info.data)} às {info.hora}
            </p>
          </div>
        </div>
        <p style={{ marginTop: 16, color: 'var(--texto-2)' }}>
          Olá, {info.tutorNome}! Aqui estão as informações do atendimento{info.profissional ? ` feito pela ${info.profissional}` : ''}.
        </p>
      </div>

      <div className="vidro painel">
        <h2>Como foi</h2>
        <p className="texto-longo">{info.resumo}</p>
      </div>

      {info.orientacoes && (
        <div className="vidro painel">
          <h2>Orientações e medicação</h2>
          <p className="texto-longo">{info.orientacoes}</p>
        </div>
      )}

      {info.retorno && (
        <div className="vidro painel" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <CalendarCheck size={22} color="var(--primaria)" />
          <div>
            <strong>Retorno sugerido</strong>
            <p style={{ color: 'var(--texto-2)' }}>{dataLonga(info.retorno)}. Para agendar, mande uma mensagem no WhatsApp da clínica.</p>
          </div>
        </div>
      )}

      <div className="vidro painel" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.9rem', color: 'var(--texto-2)' }}>
        {info.clinica.endereco && (
          <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <MapPin size={16} /> {info.clinica.endereco}
          </span>
        )}
        {info.clinica.telefone && (
          <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Phone size={16} /> {info.clinica.telefone}
          </span>
        )}
        <span style={{ fontSize: '0.8rem', color: 'var(--texto-3)' }}>Em caso de piora, entre em contato com a clínica imediatamente.</span>
      </div>
    </div>
  );
}
