import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({ titulo, subtitulo, aoFechar, children, rodape, largo = false }) {
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && aoFechar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [aoFechar]);

  return (
    <div className="modal-fundo" onMouseDown={(e) => e.target === e.currentTarget && aoFechar()}>
      <div className={`modal vidro ${largo ? 'modal-largo' : ''}`} role="dialog" aria-modal="true">
        <div className="modal-topo">
          <div>
            <h2>{titulo}</h2>
            {subtitulo && <p className="sub" style={{ color: 'var(--texto-2)', marginTop: 4 }}>{subtitulo}</p>}
          </div>
          <button className="btn btn-fantasma btn-icone" onClick={aoFechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        {children}
        {rodape && <div className="modal-rodape">{rodape}</div>}
      </div>
    </div>
  );
}

export function Campo({ rotulo, inteiro, children }) {
  return (
    <label className={`campo ${inteiro ? 'inteiro' : ''}`}>
      {rotulo}
      {children}
    </label>
  );
}
