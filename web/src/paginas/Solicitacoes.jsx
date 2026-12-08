import { MessageCircle, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useAviso, useColecao, useUsuario } from '../contexto.jsx';
import { dados } from '../dados/index.js';
import { formataTelefone, linkWhatsApp } from '../util.js';

const tempo = (iso) => {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  if (min < 1440) return `há ${Math.round(min / 60)} h`;
  return new Date(iso).toLocaleDateString('pt-BR');
};

export default function Solicitacoes() {
  const usuario = useUsuario();
  const avisar = useAviso();
  const todas = useColecao('solicitacoes');
  const abertas = (todas || []).filter((s) => s.status === 'aberta').sort((a, b) => (b.motivo === 'Emergência') - (a.motivo === 'Emergência') || a.criadoEm.localeCompare(b.criadoEm));
  const recentes = (todas || [])
    .filter((s) => s.status === 'concluida')
    .sort((a, b) => (b.concluidoEm || '').localeCompare(a.concluidoEm || ''))
    .slice(0, 10);

  async function concluir(s) {
    await dados.atualizar('solicitacoes', s.id, { status: 'concluida', concluidoPor: usuario.nome, concluidoEm: new Date().toISOString() });
    // Devolve a conversa ao chatbot: a próxima mensagem do tutor abre o menu.
    await dados.definir('conversas', s.telefone, { telefone: s.telefone, etapa: 'menu', dados: {}, atualizadoEm: new Date().toISOString() });
    avisar('Atendimento concluído. O chatbot volta a responder esse tutor.');
  }

  return (
    <>
      <div className="cabecalho">
        <div>
          <h1>Atendimento humano</h1>
          <p className="sub">Tutores que tocaram em “Falar com atendente” ou “Emergência” no WhatsApp. Enquanto estiver aqui, o bot não responde a pessoa.</p>
        </div>
      </div>

      <div className="vidro painel">
        <h3 style={{ marginBottom: 10 }}>Aguardando ({abertas.length})</h3>
        {todas === null && <div className="carregando">Carregando…</div>}
        {todas && abertas.length === 0 && <div className="vazio">Ninguém aguardando. 🎉</div>}
        <div className="linha-tempo">
          {abertas.map((s) => (
            <div key={s.id} className="registro" style={s.motivo === 'Emergência' ? { borderLeft: '4px solid var(--vermelho)' } : undefined}>
              <div className="registro-topo">
                {s.motivo === 'Emergência' && <AlertTriangle size={18} color="var(--vermelho)" />}
                <strong>{s.tutorNome || 'Tutor sem cadastro'}</strong>
                <small>{formataTelefone(s.telefone)}</small>
                <span className="tag" style={s.motivo === 'Emergência' ? { color: 'var(--vermelho)', background: 'rgba(224,82,91,.1)' } : undefined}>
                  {s.motivo}
                </span>
                <small style={{ marginLeft: 'auto' }}>{tempo(s.criadoEm)}</small>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <a className="btn btn-verde btn-p" href={linkWhatsApp(s.telefone)} target="_blank" rel="noreferrer">
                  <MessageCircle size={15} /> Abrir conversa
                </a>
                <button className="btn btn-p" onClick={() => concluir(s)}>
                  <CheckCircle2 size={15} /> Concluir e devolver ao bot
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {recentes.length > 0 && (
        <div className="vidro painel">
          <h3 style={{ marginBottom: 6 }}>Concluídos recentemente</h3>
          <table className="tabela">
            <tbody>
              {recentes.map((s) => (
                <tr key={s.id}>
                  <td>{s.tutorNome || formataTelefone(s.telefone)}</td>
                  <td>{s.motivo}</td>
                  <td>{s.concluidoPor}</td>
                  <td>{s.concluidoEm && tempo(s.concluidoEm)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
