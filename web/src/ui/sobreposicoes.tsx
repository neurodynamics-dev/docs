import { useCallback, useEffect, type ReactNode } from 'react';
import { avisar, Escolha, Janela } from '../nro';

/* Os nomes de antes sobre a janela, o recado e a escolha da biblioteca. */

export function Dialogo({ aberto, aoFechar, titulo, children, acoes, largo }: { aberto: boolean; aoFechar: () => void; titulo: string; children: ReactNode; acoes: ReactNode; largo?: boolean }) {
  return <Janela aberto={aberto} onFechar={aoFechar} titulo={titulo} tamanho={largo ? 'larga' : undefined} rodape={acoes}>{children}</Janela>;
}

type TomToast = 'ok' | 'erro' | 'aviso' | 'info';
export const useToast = () => useCallback((texto: string, tom: TomToast = 'ok') => avisar(texto, { erro: tom === 'erro' }), []);

/** Fecha o que está aberto ao clicar fora ou apertar Esc. */
export function useFora(ref: React.RefObject<HTMLElement | null>, aberto: boolean, fechar: () => void) {
  useEffect(() => {
    if (!aberto) return;
    const clique = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) fechar(); };
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && fechar();
    document.addEventListener('mousedown', clique);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('mousedown', clique); document.removeEventListener('keydown', tecla); };
  }, [ref, aberto, fechar]);
}

export function Selecao<V extends string>({ id, valor, opcoes, aoMudar, rotulo }: { id: string; valor: V; opcoes: Array<{ valor: V; rotulo: string }>; aoMudar: (v: V) => void; rotulo?: string }) {
  return <Escolha id={id} valor={valor} opcoes={opcoes} onMudar={aoMudar} rotulo={rotulo} />;
}
