import { useParams } from 'react-router-dom';
import { Printer } from 'lucide-react';
import { useConfig, useDocumento } from '../contexto.jsx';
import { TIPOS_DOCUMENTO } from './PetDetalhe.jsx';
import { dataLonga, formataTelefone, idade } from '../util.js';

export default function DocumentoImpressao() {
  const { id } = useParams();
  const config = useConfig();
  const doc = useDocumento('documentos', id);
  const pet = useDocumento('pets', doc?.petId);
  const tutor = useDocumento('tutores', doc?.tutorId);

  if (doc === undefined || (doc && (pet === undefined || tutor === undefined))) return <div className="carregando">Carregando…</div>;
  if (!doc) return <div className="vazio">Documento não encontrado.</div>;

  return (
    <>
      <div className="folha">
        <div className="folha-cab">
          <div>
            <strong style={{ fontSize: '1.15rem' }}>{config.nome}</strong>
            <small>{config.endereco}</small>
            <small>{config.telefone}</small>
          </div>
          <div style={{ textAlign: 'right', fontSize: '0.88rem' }}>
            <small>Paciente</small>
            <strong>{pet?.nome}</strong> · {[pet?.especie, pet?.raca, pet?.sexo].filter(Boolean).join(', ')}
            {pet?.nascimento && <small>Idade: {idade(pet.nascimento)}</small>}
            <small style={{ marginTop: 6 }}>Tutor(a)</small>
            <strong>{tutor?.nome}</strong>
            {tutor?.cpf && <small>CPF {tutor.cpf}</small>}
            <small>{formataTelefone(tutor?.telefone)}</small>
          </div>
        </div>
        <h2>{TIPOS_DOCUMENTO[doc.tipo]?.nome || doc.titulo}</h2>
        <div className="texto-longo">{doc.conteudo}</div>
        <p style={{ marginTop: 40 }}>{dataLonga(doc.data).replace(/^\w/, (l) => l.toUpperCase())}</p>
        <div className="assinatura">
          <div />
          <strong>{doc.autorNome}</strong>
          <br />
          <small>{doc.autorCrmv || 'Médica Veterinária'}</small>
        </div>
      </div>
      <div className="nao-imprimir">
        <button className="btn btn-primario" onClick={() => window.print()}>
          <Printer size={16} /> Imprimir / salvar PDF
        </button>
      </div>
    </>
  );
}
