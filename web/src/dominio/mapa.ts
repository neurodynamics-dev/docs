import type { EsperaDoMapa, PontoDoMapa, Ramo } from '../nro/ramos';
import type { Evento, Item, OrdemMudanca, PedidoMudanca, Pessoa } from './tipos';
import { data, diasEntre, hora } from './datas';
import { FUNCAO, prontaParaLiberar, vezDe } from './ordem';

/* As mudanças como um mapa de ramos. O tronco é o que está Released. Um
   ramo é uma mudança inteira: nasce no Change Request, continua na Change
   Order que ele origina e volta ao tronco no release. Aqui só se decide o
   que cada coisa é; quem desenha é MapaDeRamos, da biblioteca. */

export interface Mapa {
  ramos: Ramo[];
  espera: EsperaDoMapa[];
  historico: PontoDoMapa[];
  /** quem está com cópia de trabalho em check-out agora */
  editando: string[];
}

const aberta = (o: OrdemMudanca) => o.estado !== 'liberada' && o.estado !== 'cancelada';
const maiuscula = (s: string) => s.replace(/^./, c => c.toUpperCase());

/** A triagem é da Qualidade e do Owner do item. */
export const podeTriar = (p: PedidoMudanca, eu: Pessoa | undefined, item: Item | undefined) =>
  !!eu && p.estado === 'em-triagem' && (eu.funcoes.includes('qualidade') || item?.dono === eu.id);

/** A CO em Draft que já altera um dos itens do pedido: o lugar natural dele. */
export const ordemParaJuntar = (p: PedidoMudanca, ordens: OrdemMudanca[]) =>
  ordens.find(o => o.estado === 'em-preparacao' && !o.lock && o.itens.some(x => x.codigo === p.item || p.itensJunto.includes(x.codigo)));

/** Quem está com check-out numa CO: o último check-out sem check-in depois. */
export function emCheckout(o: OrdemMudanca): string[] {
  const com = new Map<string, string>();
  for (const e of [...o.eventos].sort((a, b) => a.em.localeCompare(b.em))) {
    const item = /\b[A-Z]{3}-[A-Z]{3}-\d{3}(?:-\d{1,3})?\b/.exec(e.texto)?.[0] ?? '';
    if (/^fez check-out/.test(e.texto)) com.set(item, e.pessoa);
    else if (/^(fez check-in|desfez o check-out)/.test(e.texto)) com.delete(item);
  }
  return aberta(o) ? [...new Set(com.values())] : [];
}

/** O que a linha diz: o conteúdo do ato. O verbo fica na direita. */
function ler(o: OrdemMudanca, e: Evento): Pick<PontoDoMapa, 'titulo' | 'ato' | 'tipo'> {
  const depois = (s: string) => maiuscula(s.slice(s.indexOf(':') + 1).trim());
  const assinou = o.aprovacoes.find(a => a.pessoa === e.pessoa && a.em === e.em);
  const t = e.texto;
  if (/^abriu/.test(t)) return { tipo: 'ato', titulo: /CR-\d+/.test(t) ? `Change Order do ${/CR-\d+/.exec(t)![0]}` : o.titulo, ato: { n: 'mais', rotulo: 'Abriu CO' } };
  if (/^criou/.test(t)) return { tipo: 'ato', titulo: maiuscula(t.replace(/^criou as? /, '')), ato: { n: 'copiar', rotulo: 'Preparou' } };
  if (/^fez check-in/.test(t)) return { tipo: 'ato', titulo: maiuscula(t.replace(/^fez check-in da /, '').replace(/: iteração/, ', iteração')), ato: { n: 'subir', rotulo: 'Check-in' } };
  if (/^fez check-out/.test(t)) return { tipo: 'ato', titulo: t.replace(/^fez check-out da /, ''), ato: { n: 'editar', rotulo: 'Check-out' } };
  if (/^desfez o check-out/.test(t)) return { tipo: 'ato', titulo: maiuscula(t.replace(/^desfez o /, '')), ato: { n: 'desfazer', rotulo: 'Desfez' } };
  if (/^submeteu/.test(t)) return { tipo: 'ato', titulo: `Proposta ${/In \w+/.exec(t)?.[0] ?? ''}, itens afetados em lock`, ato: { n: 'enviar', rotulo: 'Submeteu' } };
  if (/^aprovou/.test(t)) return { tipo: 'ato', titulo: assinou?.comentario ?? `Aprovação: ${/\((.+)\)/.exec(t)?.[1] ?? 'CO'}`, ato: { n: 'visto', rotulo: 'Aprovou', tom: 'ok' } };
  if (/^emitiu parecer/.test(t)) return { tipo: 'ato', titulo: assinou?.comentario ?? 'Parecer favorável do Reviewer', ato: { n: 'visto', rotulo: 'Parecer', tom: 'ok' } };
  if (/^devolveu/.test(t)) return { tipo: 'ato', titulo: depois(t), ato: { n: 'voltar', rotulo: 'Devolveu', tom: 'atencao' } };
  if (/^fez o release/.test(t)) return { tipo: 'entra', titulo: o.titulo, ato: { n: 'visto', rotulo: 'Released', tom: 'ok' } };
  if (/^juntou/.test(t)) return { tipo: 'ato', titulo: `${/CR-\d+/.exec(t)?.[0] ?? 'Change Request'} nesta Change Order`, ato: { n: 'ramo', rotulo: 'Juntou' } };
  if (/^removeu o lock/.test(t)) return { tipo: 'ato', titulo: 'Branch sem lock', ato: { n: 'cadeado-aberto', rotulo: 'Unlock' } };
  if (/lock/.test(t)) return { tipo: 'ato', titulo: depois(t), ato: { n: 'cadeado', rotulo: 'Lock' } };
  return { tipo: 'ato', titulo: maiuscula(t) };
}

/** "Falta: Qualidade e CCB." */
function falta(o: OrdemMudanca): string {
  if (prontaParaLiberar(o)) return 'Aprovações concluídas, falta o release.';
  const quem = o.aprovacoes.filter(a => a.estado === 'pendente' && a.tipo === (o.estado === 'em-revisao' ? 'parecer' : 'aprovacao')).map(a => FUNCAO[a.funcao].rotulo);
  return `${o.estado === 'em-revisao' ? 'Falta o parecer' : 'Falta a aprovação'}: ${quem.length > 1 ? `${quem.slice(0, -1).join(', ')} e ${quem.at(-1)}` : quem[0]}.`;
}

export function montarMapa({ pedidos, ordens, eu, agora, pessoa, item }: {
  pedidos: PedidoMudanca[]; ordens: OrdemMudanca[]; eu: Pessoa | undefined; agora: string;
  pessoa: (id: string) => Pessoa | undefined; item: (codigo: string) => Item | undefined;
}): Mapa {
  const dia = (em: string) => { const d = diasEntre(em, agora); return d === 0 ? 'hoje' : d === 1 ? 'ontem' : data(em).slice(0, 5); };
  const porCodigo = new Map(ordens.map(o => [o.codigo, o]));
  const ramoDo = (p: PedidoMudanca) => (p.ordem && porCodigo.has(p.ordem) ? p.ordem : p.codigo);

  /* cada ato, no ramo dele */
  const atos: Array<Evento & { ramo: string; ponto: Pick<PontoDoMapa, 'titulo' | 'ato' | 'tipo' | 'href'> }> = [];
  for (const p of pedidos) {
    atos.push({ em: p.abertoEm, pessoa: p.abertoPor, texto: '', ramo: ramoDo(p), ponto: { tipo: 'ato', titulo: p.titulo, ato: { n: 'pedido', rotulo: 'Abriu CR' } } });
    if (p.estado === 'recusado' && p.decisao) atos.push({ em: p.decisao.em, pessoa: p.decisao.pessoa, texto: '', ramo: p.codigo, ponto: { tipo: 'fim', titulo: p.decisao.motivo ?? p.titulo, ato: { n: 'fechar', rotulo: 'Recusou', tom: 'erro' } } });
  }
  for (const o of ordens) {
    const eventos = o.eventos.some(e => /^abriu/.test(e.texto)) ? o.eventos : [...o.eventos, { em: o.abertaEm, pessoa: o.dona, texto: 'abriu a CO' }];
    for (const e of eventos) atos.push({ ...e, ramo: o.codigo, ponto: { ...ler(o, e), href: `/mudancas/ordens/${o.codigo}` } });
  }
  /* no mesmo minuto, abrir vem antes de preparar */
  const peso = (t: string) => (t === '' ? 0 : /^abriu/.test(t) ? 1 : 2);
  atos.sort((a, b) => b.em.localeCompare(a.em) || peso(b.texto) - peso(a.texto));

  const nasceu = new Map<string, string>();
  for (const a of atos) nasceu.set(a.ramo, a.em);   // do mais novo ao mais velho: fica o primeiro
  const primeiro = new Map<string, number>();
  atos.forEach((a, i) => primeiro.set(a.ramo, i));

  const ramos = [...nasceu.entries()].sort((a, b) => a[1].localeCompare(b[1])).map(([id], i): Ramo => {
    const o = porCodigo.get(id);
    return { id, nome: id, cor: i, ...(o && emCheckout(o).length ? { vivo: true } : {}) };
  });

  const historico = atos.map((a, i): PontoDoMapa => ({
    id: `${a.ramo}:${a.em}:${i}`, ramo: a.ramo, dia: dia(a.em), hora: hora(a.em), pessoa: pessoa(a.pessoa) ?? null,
    ...a.ponto, ...(primeiro.get(a.ramo) === i ? { tipo: 'inicio' as const } : {}),
  }));

  const espera: EsperaDoMapa[] = [];
  for (const r of ramos) {
    const p = pedidos.find(x => x.codigo === r.id && x.estado === 'em-triagem');
    if (p) {
      const minha = podeTriar(p, eu, item(p.item));
      espera.push({ id: p.codigo, ramo: r.id, dia: dia(p.abertoEm), pessoa: pessoa(p.abertoPor) ?? null, titulo: p.titulo, sub: `Triagem: Qualidade e ${pessoa(item(p.item)?.dono ?? '')?.nome ?? 'Owner do item'}.`, acao: minha ? 'Analisar' : 'Ver', principal: minha });
    }
    const o = porCodigo.get(r.id);
    if (o && (o.estado === 'em-revisao' || o.estado === 'em-aprovacao')) {
      const minha = !!vezDe(o, eu?.id) || (prontaParaLiberar(o) && !!eu?.funcoes.includes('qualidade'));
      espera.push({ id: o.codigo, ramo: r.id, dia: dia(nasceu.get(r.id)!), pessoa: pessoa(o.dona) ?? null, titulo: o.titulo, sub: falta(o), acao: minha ? 'Analisar' : 'Ver', principal: minha });
    }
  }
  return { ramos, espera, historico, editando: [...new Set(ordens.flatMap(emCheckout))] };
}
