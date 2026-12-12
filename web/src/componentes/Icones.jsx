// Ícones em SVG (lucide) usados no lugar de emojis.
import { PawPrint, Dog, Cat } from 'lucide-react';

export const Pata = ({ size = 22 }) => <PawPrint size={size} className="icone-marca" aria-hidden="true" />;

export function IconeEspecie({ especie, size = 16 }) {
  const Icone = { Cão: Dog, Gato: Cat }[especie] || PawPrint;
  return <Icone size={size} className="icone-especie" role="img" aria-label={especie || 'Pet'} />;
}
