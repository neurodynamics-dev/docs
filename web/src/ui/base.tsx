import { Fragment, useId, type ButtonHTMLAttributes, type ReactNode } from 'react';
import * as N from '../nro';
import type { Estado, Tom } from '../dominio/tipos';
import { DEFINE_ESTADO, ESTADOS } from '../dominio/estados';
import { Dica } from './dica';

/* Os nomes que as telas do Docs já usam, com os blocos da biblioteca por
   dentro. Tela nova usa src/nro direto; quando a última deixar um nome
   destes, ele sai daqui. */

export const cx = (...xs: Array<string | false | null | undefined>) => xs.filter(Boolean).join(' ');

const TOM: Record<Tom, N.Tom> = { nominal: 'ok', caution: 'atencao', critical: 'erro', signal: 'info', idle: 'neutro' };

export function Pill({ tom, children, titulo }: { tom: Tom; children: ReactNode; titulo?: string }) {
  return <N.Estado tom={TOM[tom]} title={titulo}>{children}</N.Estado>;
}

export function PillDef({ tom, children, define }: { tom: Tom; children: ReactNode; define?: string }) {
  if (!define) return <Pill tom={tom}>{children}</Pill>;
  return <span className="n-tit"><Pill tom={tom}>{children}</Pill><Dica texto={define} rotulo={typeof children === 'string' ? children : 'estado'} /></span>;
}

export function PillEstado({ estado, definir }: { estado: Estado; definir?: boolean }) {
  const e = ESTADOS[estado];
  return <PillDef tom={e.tom} define={definir ? DEFINE_ESTADO[estado] : undefined}>{e.rotulo}</PillDef>;
}

export function Alerta({ tom = 'signal', titulo, children, acao }: { tom?: Tom; titulo: ReactNode; children?: ReactNode; acao?: ReactNode }) {
  return <N.Nota tom={TOM[tom]} titulo={titulo} acao={acao}>{children}</N.Nota>;
}

export type Variante = 'solid' | 'ghost' | 'claro' | 'danger';
const TIPO = { solid: 'solid', ghost: 'ghost', claro: 'ghost', danger: 'perigo' } as const;

export function Botao({ variante = 'ghost', ...resto }: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; mini?: boolean }) {
  return <N.Botao type="button" tipo={TIPO[variante]} {...resto} />;
}

export function Rotulo({ children, as: Tag = 'span' }: { children: ReactNode; as?: 'span' | 'h2' | 'h3' | 'dt' }) {
  return <Tag className="n-rot">{children}</Tag>;
}

/** eyebrow: o que ficava em caixa alta acima do título desce para a linha de dados. */
export function Cabecalho({ voltar, trilha, eyebrow, titulo, acoes, meta, dica }: {
  voltar?: ReactNode; trilha?: ReactNode[]; eyebrow?: ReactNode; titulo: ReactNode; acoes?: ReactNode; meta?: ReactNode; dica?: string;
}) {
  return (
    <header className="n-cab">
      {voltar}
      {trilha && <nav className="n-trilha" aria-label="Trilha">{trilha.map((t, i) => <Fragment key={i}>{t}</Fragment>)}</nav>}
      <div className="n-cab-linha">
        {dica ? <div className="n-tit"><h1>{titulo}</h1><Dica texto={dica} rotulo={typeof titulo === 'string' ? titulo : 'esta tela'} /></div> : <h1>{titulo}</h1>}
        {acoes && <div className="n-cab-acoes">{acoes}</div>}
      </div>
      {(eyebrow || meta) && <div className="n-cab-meta">{eyebrow && <span>{eyebrow}</span>}{meta}</div>}
    </header>
  );
}

export const Codigo = ({ children }: { children: ReactNode }) => <span className="n-cod">{children}</span>;

export interface OpcaoNav<K extends string> { chave: K; rotulo: ReactNode; n?: number; /** contador de pendência da pessoa: Synapse */ sua?: boolean }

/** As seções da tela. */
export function SectionNav<K extends string>({ itens, atual, aoEscolher, rotulo }: { itens: OpcaoNav<K>[]; atual: K; aoEscolher: (k: K) => void; rotulo: string }) {
  return (
    <nav className="n-secoes" aria-label={rotulo}>
      {itens.map(i => (
        <button key={i.chave} type="button" aria-current={i.chave === atual ? 'page' : undefined} onClick={() => aoEscolher(i.chave)}>
          {i.rotulo}{i.n !== undefined && <span className={cx('n', i.sua && 'sua')}>{i.n.toLocaleString('pt-BR')}</span>}
        </button>
      ))}
    </nav>
  );
}

/** O nível 2, dentro de uma seção. */
export function Abas<K extends string>({ itens, atual, aoEscolher, rotulo }: { itens: OpcaoNav<K>[]; atual: K; aoEscolher: (k: K) => void; rotulo: string }) {
  return (
    <div className="n-secoes" role="tablist" aria-label={rotulo}>
      {itens.map(i => (
        <button key={i.chave} type="button" role="tab" aria-selected={i.chave === atual} onClick={() => aoEscolher(i.chave)}>
          {i.rotulo}{i.n !== undefined && <span className={cx('n', i.sua && 'sua')}>{i.n}</span>}
        </button>
      ))}
    </div>
  );
}

export function Segmented<K extends string>({ opcoes, valor, aoMudar, rotulo, desativadas }: { opcoes: Array<{ chave: K; rotulo: ReactNode }>; valor: K | undefined; aoMudar: (k: K) => void; rotulo: string; desativadas?: K[] }) {
  return <N.Recorte rotulo={rotulo} atual={valor as K} onMudar={aoMudar} itens={opcoes.map(o => ({ k: o.chave, rotulo: o.rotulo, desligado: desativadas?.includes(o.chave) }))} />;
}

export function Chip({ on, children, onClick }: { on?: boolean; children: ReactNode; onClick?: () => void }) {
  return <N.Marcavel ligada={!!on} onMudar={() => onClick?.()}>{children}</N.Marcavel>;
}

/** dica: a regra do campo, no (i). nota: um dado curto embaixo (o número que a cópia vai receber). */
export function Campo({ rotulo, dica, nota, erro, children, id }: { rotulo: ReactNode; dica?: string; nota?: ReactNode; erro?: ReactNode; children: (id: string) => ReactNode; id?: string }) {
  const gerado = useId(), i = id ?? gerado, nome = <label htmlFor={i}>{rotulo}</label>;
  return (
    <div className={cx('fld', !!erro && 'erro')}>
      {dica ? <div className="n-tit">{nome}<Dica texto={dica} rotulo={typeof rotulo === 'string' ? rotulo : 'campo'} /></div> : nome}
      {children(i)}
      {erro ? <p className="n-erro" role="alert">{erro}</p> : nota && <p className="n-ajuda">{nota}</p>}
    </div>
  );
}

export function Spec({ pares, className }: { pares: Array<[ReactNode, ReactNode] | null | false>; className?: string }) {
  return (
    <dl className={cx('n-pares', className)}>
      {pares.map((p, i) => p && <div key={i}><dt>{p[0]}</dt><dd>{p[1]}</dd></div>)}
    </dl>
  );
}

/** Os passos de um formulário comprido. */
export function Etapas({ etapas, atual, aoEscolher, rotulo }: { etapas: string[]; atual: number; aoEscolher?: (i: number) => void; rotulo: string }) {
  return (
    <ol className="n-caminho" aria-label={rotulo}>
      {etapas.map((e, i) => {
        const s = i < atual ? 'feito' : i === atual ? 'agora' : 'falta';
        const nome = <><b title={e}>{e}</b>{s === 'feito' && <N.Ic n="visto" />}</>;
        return (
          <li key={e} className={s} aria-current={s === 'agora' ? 'step' : undefined}>
            {aoEscolher && i < atual ? <button type="button" className="n-etapa" onClick={() => aoEscolher(i)}>{nome}</button> : <span className="n-etapa">{nome}</span>}
          </li>
        );
      })}
    </ol>
  );
}

export function Vazio({ titulo, texto, acao }: { glyph?: ReactNode; titulo: ReactNode; texto?: ReactNode; acao?: ReactNode }) {
  return <div className="n-vazio"><b>{titulo}</b>{texto && <p>{texto}</p>}{acao && <div className="n-acoes">{acao}</div>}</div>;
}

export function Avatar({ nome, tamanho = 30 }: { nome: string; tamanho?: number }) {
  return <N.Retrato pessoa={{ nome }} tam={tamanho <= 30 ? 'p' : undefined} decorativo />;
}

export function Metrica({ rotulo, valor, variacao, tom }: { rotulo: string; valor: string; variacao: string; tom: 'bom' | 'ruim' | 'neutro' }) {
  return <N.Metrica rotulo={rotulo} valor={valor} pe={<N.Estado fraco tom={tom === 'bom' ? 'ok' : tom === 'ruim' ? 'atencao' : 'neutro'}>{variacao}</N.Estado>} />;
}

export function Barras({ itens, rotulo }: { itens: Array<{ k: string; n: number }>; rotulo: string }) {
  const max = Math.max(1, ...itens.map(i => i.n));
  return (
    <div className="barras" role="list" aria-label={rotulo}>
      {itens.map(i => <div className="barra" key={i.k} role="listitem"><span className="k">{i.k}</span><N.Progresso valor={(100 * i.n) / max} rotulo={i.k} /><span className="n">{i.n}</span></div>)}
    </div>
  );
}

export const Esqueleto = ({ linhas = 3 }: { linhas?: number; altura?: number }) => <N.Esqueleto linhas={linhas} />;

export function Cartao({ titulo, dica, acao, children, className, rotulo }: { titulo?: ReactNode; dica?: string; acao?: ReactNode; children: ReactNode; className?: string; rotulo?: string }) {
  return <N.Secao titulo={titulo} info={dica} acoes={acao} className={className} aria-label={rotulo}>{children}</N.Secao>;
}

export function ErroTela({ erro, acao }: { erro: unknown; acao?: ReactNode }) {
  return <><N.Erro erro={erro} />{acao}</>;
}
