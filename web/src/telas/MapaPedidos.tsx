import { useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useItensPorCodigo, useNomes, useOrdens, useSessao, useTriar } from '../api/consultas';
import type { ItemAfetado, OrdemMudanca, PedidoMudanca } from '../dominio/tipos';
import { hora, quando } from '../dominio/datas';
import { montarMapa, ordemParaJuntar, podeTriar } from '../dominio/mapa';
import { FUNCAO } from '../dominio/ordem';
import { CRITERIOS_IMPACTO, RITOS } from '../dominio/rito';
import { avisar, Botao, Estado, falhou, Ic, MapaDeRamos, Nota, Progresso, Retrato } from '../nro';
import { ComCodigos, LinkCodigo, useAgora } from './comum';

/* O mapa das mudanças: o que está Released é o tronco, cada mudança é um
   ramo. O que espera decisão fica acima da linha do agora e se decide ali
   mesmo; a assinatura de uma CO continua na página dela. */

const PASSO = 10;

export function MapaPedidos({ pedidos, aberto, abrir }: { pedidos: PedidoMudanca[]; aberto?: string; abrir: (id: string | undefined) => void }) {
  const { data: ordens = [] } = useOrdens();
  const { data: sessao } = useSessao();
  const { pessoa } = useNomes();
  const item = useItensPorCodigo();
  const agora = useAgora();
  const [ver, setVer] = useState(PASSO);
  const mapa = useMemo(() => montarMapa({ pedidos, ordens, eu: sessao?.pessoa, agora, pessoa, item }), [pedidos, ordens, sessao, agora, pessoa, item]);
  const comigo = mapa.espera.filter(e => e.principal).length;

  return (
    <section className="n-superficie">
      <MapaDeRamos
        rotulo="Mapa das mudanças"
        tronco="Released"
        titulo="Aguardando decisão"
        vazio="Nenhuma mudança aguarda decisão."
        ramos={mapa.ramos}
        espera={mapa.espera}
        historico={mapa.historico.slice(0, ver)}
        agora={hora(agora)}
        aberto={mapa.espera.some(e => e.id === aberto) ? aberto : undefined}
        onAbrir={abrir}
        mais={{ n: mapa.historico.length - ver, mostrar: () => setVer(mapa.historico.length) }}
        extra={
          <span className="cr-agora">
            {comigo > 0 && <Estado tom="atencao">{comigo} com você</Estado>}
            {mapa.editando.length > 0 && <Estado tom="info">{mapa.editando.length} em check-out</Estado>}
          </span>
        }
        cartao={id => {
          const p = pedidos.find(x => x.codigo === id), o = ordens.find(x => x.codigo === id);
          return p ? <CartaoPedido p={p} ordens={ordens} abrir={abrir} /> : o ? <CartaoOrdem o={o} pedido={pedidos.find(x => x.ordem === o.codigo)} /> : null;
        }}
      />
    </section>
  );
}

function Itens({ itens }: { itens: Array<Pick<ItemAfetado, 'codigo' | 'de' | 'para'>> }) {
  const item = useItensPorCodigo();
  return (
    <ul className="cr-itens" aria-label="Itens afetados">
      {itens.map(i => (
        <li key={i.codigo}>
          <LinkCodigo codigo={i.codigo} />
          <span>{item(i.codigo)?.titulo}</span>
          <span className="cr-rev" aria-label={i.para ? `Revisão ${i.de} para ${i.para}` : undefined}>Rev. {i.de}{i.para && <><Ic n="seta-direita" /><b>{i.para}</b></>}</span>
        </li>
      ))}
    </ul>
  );
}

function CartaoPedido({ p, ordens, abrir }: { p: PedidoMudanca; ordens: OrdemMudanca[]; abrir: (id: string | undefined) => void }) {
  const { nome } = useNomes();
  const { data: sessao } = useSessao();
  const item = useItensPorCodigo();
  const agora = useAgora();
  const navegar = useNavigate();
  const triar = useTriar();
  const [motivo, setMotivo] = useState<string | null>(null);
  const junto = ordemParaJuntar(p, ordens);
  const comuns = junto ? [p.item, ...p.itensJunto].filter(c => junto.itens.some(i => i.codigo === c)) : [];
  const afeta = CRITERIOS_IMPACTO.slice(0, 3).filter((_, i) => p.respostas[i] === 'sim'), duvida = CRITERIOS_IMPACTO.filter((_, i) => p.respostas[i] === 'nao-sei');
  const decidir = (triagem: Parameters<typeof triar.mutate>[0]['triagem']) =>
    triar.mutate({ codigo: p.codigo, triagem }, {
      onSuccess: r => {
        abrir(undefined);
        requestAnimationFrame(() => document.querySelector<HTMLElement>('.n-ramos .espera button')?.focus());
        avisar(r.estado === 'recusado' ? `${p.codigo} recusado.` : `${p.codigo} na ${r.ordem}.`, r.ordem ? { acao: { rotulo: `Abrir ${r.ordem}`, fazer: () => void navegar({ to: '/mudancas/ordens/$codigo', params: { codigo: r.ordem! } }) } } : {});
      },
      onError: falhou,
    });

  return (
    <>
      <p>{p.problema}</p>
      <Itens itens={[p.item, ...p.itensJunto].map(c => ({ codigo: c, de: item(c)?.revisao ?? '', para: '' }))} />
      <dl className="cr-fatos">
        <div><dt>Solicitante</dt><dd>{nome(p.abertoPor)}, {quando(p.abertoEm, agora)}</dd></div>
        <div><dt>Workflow</dt><dd>{RITOS[p.rito].nome}</dd></div>
        <div><dt>Origem</dt><dd><ComCodigos texto={p.origem} /></dd></div>
        <div><dt>Impacto</dt><dd>{afeta.length ? afeta.map(c => c.rotulo).join(', ') : duvida.length ? `${duvida.map(c => c.rotulo).join(', ')} a confirmar` : 'Sem impacto apontado'}</dd></div>
      </dl>
      {junto && <Nota tom="info" titulo={`${junto.codigo} já altera ${comuns.join(' e ')}`} />}
      {!podeTriar(p, sessao?.pessoa, item(p.item)) ? null : motivo === null ? (
        <div className="n-acoes">
          {junto && <Botao type="button" tipo="confirma" ocupado={triar.isPending} onClick={() => decidir({ decisao: 'juntar', ordem: junto.codigo })}>Juntar à {junto.codigo}</Botao>}
          <Botao type="button" tipo={junto ? 'ghost' : 'confirma'} ocupado={!junto && triar.isPending} onClick={() => decidir({ decisao: 'aceitar' })}>{junto ? 'Abrir outra CO' : 'Aceitar'}</Botao>
          <Botao type="button" tipo="ghost" onClick={() => setMotivo('')}>Recusar</Botao>
        </div>
      ) : (
        <form className="cr-recusa" onSubmit={e => { e.preventDefault(); decidir({ decisao: 'recusar', motivo }); }}>
          <label htmlFor={`rec-${p.codigo}`}>Motivo da recusa</label>
          <input id={`rec-${p.codigo}`} autoFocus value={motivo} onChange={e => setMotivo(e.target.value)} minLength={10} required />
          <Botao type="submit" tipo="perigo" ocupado={triar.isPending}>Recusar</Botao>
          <Botao type="button" tipo="ghost" onClick={() => setMotivo(null)}>Cancelar</Botao>
        </form>
      )}
    </>
  );
}

function CartaoOrdem({ o, pedido }: { o: OrdemMudanca; pedido?: PedidoMudanca }) {
  const { pessoa } = useNomes();
  const { data: sessao } = useSessao();
  const feitas = o.aprovacoes.filter(a => a.estado !== 'pendente').length;
  const minha = o.aprovacoes.some(a => a.estado === 'pendente' && a.pessoa === sessao?.pessoa.id);
  return (
    <>
      {pedido && <p>{pedido.problema}</p>}
      <Itens itens={o.itens} />
      <div className="cr-assinaturas">
        <span>{feitas} de {o.aprovacoes.length} assinaturas</span>
        <Progresso valor={(feitas / o.aprovacoes.length) * 100} rotulo="Assinaturas" />
        <ul>
          {o.aprovacoes.map(a => (
            <li key={a.funcao}><Retrato pessoa={pessoa(a.pessoa) ?? null} tam="p" decorativo /><span>{FUNCAO[a.funcao].rotulo}<small>{pessoa(a.pessoa)?.nome}</small></span>{a.estado === 'pendente' ? <Estado tom="neutro">Pendente</Estado> : <Estado tom="ok">Assinou</Estado>}</li>
          ))}
        </ul>
      </div>
      {o.conflito && <Nota tom="atencao" titulo={`${o.conflito.ordem} altera o mesmo item`}><ComCodigos texto={o.conflito.texto} /></Nota>}
      <div className="n-acoes">
        <LinkCodigo codigo={o.codigo} className={minha ? 'btn solid' : 'btn ghost'}>{minha ? `Assinar a ${o.codigo}` : `Abrir a ${o.codigo}`}</LinkCodigo>
      </div>
    </>
  );
}
