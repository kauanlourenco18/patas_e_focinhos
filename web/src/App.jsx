import { Routes, Route, Navigate } from 'react-router-dom';
import { useUsuario } from './contexto.jsx';
import Layout from './componentes/Layout.jsx';
import Login from './paginas/Login.jsx';
import Agenda from './paginas/Agenda.jsx';
import Kanban from './paginas/Kanban.jsx';
import Bloqueios from './paginas/Bloqueios.jsx';
import Tutores from './paginas/Tutores.jsx';
import TutorDetalhe from './paginas/TutorDetalhe.jsx';
import PetDetalhe from './paginas/PetDetalhe.jsx';
import Solicitacoes from './paginas/Solicitacoes.jsx';
import Configuracoes from './paginas/Configuracoes.jsx';
import DocumentoImpressao from './paginas/DocumentoImpressao.jsx';
import PaginaTutor from './paginas/PaginaTutor.jsx';

function Protegida({ children, soDoutora = false }) {
  const usuario = useUsuario();
  if (usuario === undefined) return <div className="carregando">Carregando…</div>;
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.semPerfil) {
    return (
      <div className="login-pagina">
        <div className="login vidro">
          <h2>Acesso sem perfil</h2>
          <p>
            Sua conta ({usuario.email}) existe, mas ainda não tem um perfil na clínica. Peça para a doutora criar seu acesso em
            Configurações → Equipe.
          </p>
        </div>
      </div>
    );
  }
  if (soDoutora && usuario.papel !== 'doutora') return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/a/:token" element={<PaginaTutor />} />
      <Route
        path="/documentos/:id/imprimir"
        element={
          <Protegida>
            <DocumentoImpressao />
          </Protegida>
        }
      />
      <Route
        element={
          <Protegida>
            <Layout />
          </Protegida>
        }
      >
        <Route index element={<Agenda />} />
        <Route path="kanban" element={<Kanban />} />
        <Route path="bloqueios" element={<Bloqueios />} />
        <Route path="tutores" element={<Tutores />} />
        <Route path="tutores/:id" element={<TutorDetalhe />} />
        <Route path="pets/:id" element={<PetDetalhe />} />
        <Route path="atendimento" element={<Solicitacoes />} />
        <Route
          path="configuracoes"
          element={
            <Protegida soDoutora>
              <Configuracoes />
            </Protegida>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
