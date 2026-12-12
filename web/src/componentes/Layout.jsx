import { NavLink, Outlet } from 'react-router-dom';
import { CalendarDays, KanbanSquare, Ban, Users, Headset, Settings, LogOut } from 'lucide-react';
import { useColecao, useUsuario } from '../contexto.jsx';
import { dados } from '../dados/index.js';
import { PAPEIS } from '@shared/constantes.js';
import { iniciais } from '../util.js';
import { Pata } from './Icones.jsx';

const ABERTAS = [['status', '==', 'aberta']];

export default function Layout() {
  const usuario = useUsuario();
  const abertas = useColecao('solicitacoes', ABERTAS);

  const itens = [
    { to: '/', icone: CalendarDays, nome: 'Agenda', end: true },
    { to: '/kanban', icone: KanbanSquare, nome: 'Semana (kanban)' },
    { to: '/atendimento', icone: Headset, nome: 'Atendimento', contador: abertas?.length },
    { to: '/tutores', icone: Users, nome: 'Tutores e pets' },
    { to: '/bloqueios', icone: Ban, nome: 'Bloqueios' },
    ...(usuario.papel === 'doutora' ? [{ to: '/configuracoes', icone: Settings, nome: 'Configurações' }] : []),
  ];

  return (
    <div className="app">
      <aside className="lateral vidro">
        <div className="marca">
          <div className="marca-icone"><Pata /></div>
          <div>
            <strong>Patas e Focinhos</strong>
            <span>Painel da clínica</span>
          </div>
        </div>
        {itens.map(({ to, icone: Icone, nome, end, contador }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item ${isActive ? 'ativo' : ''}`} title={nome}>
            <Icone size={19} />
            <span>{nome}</span>
            {contador > 0 && <b className="contador">{contador}</b>}
          </NavLink>
        ))}
        <div className="lateral-rodape">
          {dados.modo === 'demo' && (
            <div className="selo-demo">
              Modo demonstração: dados só neste navegador.{' '}
              <a href="#" onClick={(e) => (e.preventDefault(), dados.restaurarDemo())}>
                Restaurar exemplo
              </a>
            </div>
          )}
          <div className="usuario-chip">
            <div className="avatar">{iniciais(usuario.nome)}</div>
            <div>
              <strong style={{ fontSize: '0.88rem' }}>{usuario.nome}</strong>
              <small>{PAPEIS[usuario.papel]}</small>
            </div>
          </div>
          <button className="btn btn-fantasma btn-p" onClick={() => dados.sair()}>
            <LogOut size={15} /> Sair
          </button>
        </div>
      </aside>
      <main className="conteudo">
        <Outlet />
      </main>
    </div>
  );
}
