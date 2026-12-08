import { useEffect, useState } from 'react';
import { Plus, Trash2, Save, UserPlus } from 'lucide-react';
import { DIAS_SEMANA, PAPEIS } from '@shared/constantes.js';
import { useAviso, useColecao, useConfig } from '../contexto.jsx';
import { dados } from '../dados/index.js';
import Modal, { Campo } from '../componentes/Modal.jsx';

function NovoUsuarioModal({ aoFechar }) {
  const avisar = useAviso();
  const [f, setF] = useState({ nome: '', email: '', senha: '', papel: 'secretaria', crmv: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const [salvando, setSalvando] = useState(false);
  async function salvar() {
    setSalvando(true);
    try {
      await dados.criarUsuario(f);
      avisar(`Acesso criado para ${f.nome}`);
      aoFechar();
    } catch (e) {
      avisar(e.code === 'auth/email-already-in-use' ? 'Esse e-mail já tem conta.' : e.message, 'erro');
    } finally {
      setSalvando(false);
    }
  }
  return (
    <Modal
      titulo="Novo acesso"
      subtitulo="A pessoa entra no painel com esse e-mail e senha."
      aoFechar={aoFechar}
      rodape={
        <>
          <button className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn btn-primario" disabled={salvando || !f.nome || !f.email || f.senha.length < 6} onClick={salvar}>
            Criar acesso
          </button>
        </>
      }
    >
      <div className="grade-form">
        <Campo rotulo="Nome" inteiro>
          <input value={f.nome} onChange={set('nome')} />
        </Campo>
        <Campo rotulo="E-mail">
          <input type="email" value={f.email} onChange={set('email')} />
        </Campo>
        <Campo rotulo="Senha inicial (mín. 6)">
          <input type="text" value={f.senha} onChange={set('senha')} />
        </Campo>
        <Campo rotulo="Função">
          <select value={f.papel} onChange={set('papel')}>
            {Object.entries(PAPEIS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Campo>
        {f.papel === 'doutora' && (
          <Campo rotulo="CRMV">
            <input value={f.crmv} onChange={set('crmv')} />
          </Campo>
        )}
      </div>
    </Modal>
  );
}

export default function Configuracoes() {
  const salva = useConfig();
  const avisar = useAviso();
  const usuarios = useColecao('usuarios');
  const [c, setC] = useState(salva);
  const [aba, setAba] = useState('clinica');
  const [novoUsuario, setNovoUsuario] = useState(false);
  useEffect(() => setC(salva), [salva]);

  const mudou = JSON.stringify(c) !== JSON.stringify(salva);
  const set = (k) => (e) => setC({ ...c, [k]: e.target.type === 'number' ? Number(e.target.value) : e.target.value });

  async function salvar() {
    const limpo = { ...c, lembretes: { ...c.lembretes, diasAntes: [...new Set(c.lembretes.diasAntes.filter((n) => n > 0))].sort((a, b) => b - a) } };
    await dados.definir('config', 'clinica', limpo);
    avisar('Configurações salvas');
  }

  const setFaixa = (dia, i, pos, valor) => {
    const f = structuredClone(c.funcionamento);
    f[dia][i][pos] = valor;
    setC({ ...c, funcionamento: f });
  };
  const addFaixa = (dia) => {
    const f = structuredClone(c.funcionamento);
    f[dia] = [...(f[dia] || []), f[dia]?.length ? ['14:00', '18:00'] : ['08:00', '12:00']];
    setC({ ...c, funcionamento: f });
  };
  const remFaixa = (dia, i) => {
    const f = structuredClone(c.funcionamento);
    f[dia].splice(i, 1);
    setC({ ...c, funcionamento: f });
  };
  const setServico = (i, k, v) => {
    const s = structuredClone(c.servicos);
    s[i][k] = v;
    setC({ ...c, servicos: s });
  };

  return (
    <>
      <div className="cabecalho">
        <div>
          <h1>Configurações</h1>
          <p className="sub">O chatbot usa estas regras para oferecer horários aos tutores.</p>
        </div>
        <div className="acoes">
          <button className="btn btn-primario" disabled={!mudou} onClick={salvar}>
            <Save size={16} /> Salvar alterações
          </button>
        </div>
      </div>

      <div className="abas">
        {[['clinica', 'Clínica'], ['horarios', 'Horários'], ['servicos', 'Serviços'], ['lembretes', 'Agenda e lembretes'], ['equipe', 'Equipe']].map(([k, v]) => (
          <button key={k} className={`aba ${aba === k ? 'ativa' : ''}`} onClick={() => setAba(k)}>
            {v}
          </button>
        ))}
      </div>

      {aba === 'clinica' && (
        <div className="vidro painel grade-form">
          <Campo rotulo="Nome da clínica" inteiro>
            <input value={c.nome} onChange={set('nome')} />
          </Campo>
          <Campo rotulo="Telefone">
            <input value={c.telefone} onChange={set('telefone')} />
          </Campo>
          <Campo rotulo="Endereço (vai nas mensagens de confirmação)">
            <input value={c.endereco} onChange={set('endereco')} />
          </Campo>
        </div>
      )}

      {aba === 'horarios' && (
        <div className="vidro painel">
          <table className="tabela">
            <tbody>
              {DIAS_SEMANA.map((nome, dia) => (
                <tr key={dia}>
                  <td style={{ width: 120 }}>
                    <strong>{nome}</strong>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                      {(c.funcionamento[dia] || []).length === 0 && <span style={{ color: 'var(--texto-3)' }}>Fechado</span>}
                      {(c.funcionamento[dia] || []).map(([ini, fim], i) => (
                        <span key={i} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <input className="input" type="time" step={1800} value={ini} onChange={(e) => setFaixa(dia, i, 0, e.target.value)} />
                          até
                          <input className="input" type="time" step={1800} value={fim} onChange={(e) => setFaixa(dia, i, 1, e.target.value)} />
                          <button className="btn btn-fantasma btn-icone" onClick={() => remFaixa(dia, i)} aria-label="Remover faixa">
                            <Trash2 size={15} />
                          </button>
                        </span>
                      ))}
                      {(c.funcionamento[dia] || []).length < 3 && (
                        <button className="btn btn-p" onClick={() => addFaixa(dia)}>
                          <Plus size={14} /> Faixa
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p style={{ fontSize: '0.82rem', color: 'var(--texto-3)', marginTop: 12 }}>
            A agenda trabalha em blocos de {c.intervaloMin} minutos. Use horários terminados em :00 ou :30.
          </p>
        </div>
      )}

      {aba === 'servicos' && (
        <div className="vidro painel">
          <table className="tabela">
            <thead>
              <tr>
                <th>Serviço (aparece no WhatsApp)</th>
                <th>Duração</th>
                <th>Ativo</th>
              </tr>
            </thead>
            <tbody>
              {c.servicos.map((s, i) => (
                <tr key={s.id}>
                  <td>
                    <input className="input" value={s.nome} maxLength={24} onChange={(e) => setServico(i, 'nome', e.target.value)} />
                  </td>
                  <td>
                    <select className="input" value={s.duracaoMin} onChange={(e) => setServico(i, 'duracaoMin', Number(e.target.value))}>
                      {[30, 60, 90, 120].map((m) => (
                        <option key={m} value={m}>
                          {m} min
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input type="checkbox" checked={s.ativo !== false} onChange={(e) => setServico(i, 'ativo', e.target.checked)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button
            className="btn btn-p"
            style={{ marginTop: 12 }}
            disabled={c.servicos.length >= 8}
            onClick={() => setC({ ...c, servicos: [...c.servicos, { id: `srv${Date.now().toString(36)}`, nome: 'Novo serviço', duracaoMin: 30, ativo: true }] })}
          >
            <Plus size={14} /> Adicionar serviço
          </button>
          <p style={{ fontSize: '0.82rem', color: 'var(--texto-3)', marginTop: 10 }}>Máximo de 8 serviços (limite da lista do WhatsApp). Nomes com até 24 caracteres.</p>
        </div>
      )}

      {aba === 'lembretes' && (
        <div className="vidro painel grade-form">
          <Campo rotulo="Até quantos dias à frente o bot oferece horários">
            <input type="number" min={1} max={90} value={c.diasAgendaveis} onChange={set('diasAgendaveis')} />
          </Campo>
          <Campo rotulo="Antecedência mínima (horas)">
            <input type="number" min={0} max={48} value={c.antecedenciaMinHoras} onChange={set('antecedenciaMinHoras')} />
          </Campo>
          <label className="campo campo-check inteiro">
            <input type="checkbox" checked={c.lembretes.ativo} onChange={(e) => setC({ ...c, lembretes: { ...c.lembretes, ativo: e.target.checked } })} />
            Enviar lembretes automáticos pelo WhatsApp
          </label>
          <Campo rotulo="Enviar com quantos dias de antecedência (separe por vírgula)">
            <input
              value={c.lembretes.diasAntes.join(', ')}
              onChange={(e) =>
                setC({ ...c, lembretes: { ...c.lembretes, diasAntes: e.target.value.split(',').map((x) => Number(x.trim())).filter((n) => !Number.isNaN(n)) } })
              }
              placeholder="7, 1"
            />
          </Campo>
          <Campo rotulo="Horário de envio">
            <input type="time" value={c.lembretes.hora} onChange={(e) => setC({ ...c, lembretes: { ...c.lembretes, hora: e.target.value } })} />
          </Campo>
          <p className="inteiro" style={{ fontSize: '0.82rem', color: 'var(--texto-3)' }}>
            Cada lembrete usa um template aprovado pela Meta e é cobrado por mensagem. Consultas marcadas em cima da hora pulam os lembretes que já
            passaram.
          </p>
        </div>
      )}

      {aba === 'equipe' && (
        <div className="vidro painel">
          <div style={{ display: 'flex', marginBottom: 8 }}>
            <button className="btn btn-p" style={{ marginLeft: 'auto' }} onClick={() => setNovoUsuario(true)}>
              <UserPlus size={15} /> Novo acesso
            </button>
          </div>
          <table className="tabela">
            <thead>
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Função</th>
                <th>CRMV</th>
              </tr>
            </thead>
            <tbody>
              {(usuarios || []).map((u) => (
                <tr key={u.id}>
                  <td>{u.nome}</td>
                  <td>{u.email}</td>
                  <td>{PAPEIS[u.papel]}</td>
                  <td>{u.crmv || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {novoUsuario && <NovoUsuarioModal aoFechar={() => setNovoUsuario(false)} />}
    </>
  );
}
