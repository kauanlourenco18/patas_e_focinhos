import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { CONFIG_PADRAO } from '@shared/constantes.js';
import { dados } from './dados/index.js';

// ---------- usuário logado ----------
const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(undefined); // undefined = carregando
  useEffect(() => dados.observarUsuario(setUsuario), []);
  return <AuthCtx.Provider value={usuario}>{children}</AuthCtx.Provider>;
}
export const useUsuario = () => useContext(AuthCtx);

// ---------- avisos (toasts) ----------
const AvisoCtx = createContext(() => {});
export function AvisoProvider({ children }) {
  const [avisos, setAvisos] = useState([]);
  const avisar = useCallback((texto, tipo = 'ok') => {
    const id = Math.random();
    setAvisos((a) => [...a, { id, texto, tipo }]);
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), 3500);
  }, []);
  return (
    <AvisoCtx.Provider value={avisar}>
      {children}
      <div className="avisos">
        {avisos.map((a) => (
          <div key={a.id} className={`aviso aviso-${a.tipo}`}>
            {a.texto}
          </div>
        ))}
      </div>
    </AvisoCtx.Provider>
  );
}
export const useAviso = () => useContext(AvisoCtx);

// ---------- dados em tempo real ----------
export function useColecao(nome, filtros = [], { ativo = true } = {}) {
  const chave = JSON.stringify(filtros);
  const [itens, setItens] = useState(null);
  useEffect(() => {
    if (!ativo) return undefined;
    setItens(null);
    return dados.observar(nome, JSON.parse(chave), setItens);
  }, [nome, chave, ativo]);
  return itens;
}

export function useDocumento(nome, id) {
  const filtros = useMemo(() => [], []);
  const lista = useColecao(nome, filtros, { ativo: Boolean(id) });
  if (!id) return null;
  return lista ? lista.find((x) => x.id === id) || null : undefined;
}

export function useConfig() {
  const lista = useColecao('config');
  const salva = lista?.find((x) => x.id === 'clinica');
  return useMemo(() => ({ ...CONFIG_PADRAO, ...(salva || {}) }), [salva]);
}
