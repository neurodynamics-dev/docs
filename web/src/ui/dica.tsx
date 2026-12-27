import type { ReactNode } from 'react';
import { Info } from '../nro';

/* A explicação mora no (i) da biblioteca: abre com o mouse, o foco e o
   toque. Aqui fica só o nome que as telas do Docs já usam. */

export function Dica({ texto, rotulo }: { texto: string; rotulo?: string }) {
  return <Info sobre={(rotulo ?? 'esta tela').replace(/^(Definição|Regra): /, '').toLowerCase()}>{texto}</Info>;
}

/** Um termo com a definição no ícone ao lado. */
export function Termo({ children, define, rotulo }: { children: ReactNode; define: string; rotulo?: string }) {
  return <span className="n-tit">{children}<Dica texto={define} rotulo={rotulo ?? (typeof children === 'string' ? children : 'termo')} /></span>;
}
