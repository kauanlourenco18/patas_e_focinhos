import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useUsuario } from '../contexto.jsx';
import { dados } from '../dados/index.js';
import { Campo } from '../componentes/Modal.jsx';
import { Pata } from '../componentes/Icones.jsx';

export default function Login() {
  const usuario = useUsuario();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to="/" replace />;

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      await dados.entrar(email, senha);
    } catch (err) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="login-pagina">
      <form className="login vidro" onSubmit={enviar}>
        <div className="marca">
          <div className="marca-icone"><Pata /></div>
          <div>
            <strong>Patas e Focinhos</strong>
            <span>Painel da clínica</span>
          </div>
        </div>
        <h1>Entrar</h1>
        <Campo rotulo="E-mail">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </Campo>
        <Campo rotulo="Senha">
          <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
        </Campo>
        {erro && <div className="alerta alerta-vermelho">{erro}</div>}
        <button className="btn btn-primario" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
        {dados.modo === 'demo' && (
          <div className="dica-demo">
            <strong>Modo demonstração</strong>
            <br />
            Doutora: doutora@demo.com · 123456
            <br />
            Secretária: secretaria@demo.com · 123456
          </div>
        )}
      </form>
    </div>
  );
}
