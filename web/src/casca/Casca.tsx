import { Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Casca as CascaNro, melhores, Paleta } from '../nro';
import { useAvisos, useSessao } from '../api/consultas';
import { useApi } from '../api/contexto';
import { lugares } from './lugares';
import { TrocarPessoa } from './TrocarPessoa';

/* A casca é a da biblioteca; aqui fica o que é do Docs: os lugares, o que
   a busca acha e a troca de pessoa da demonstração. */

export function Casca() {
  const [troca, setTroca] = useState(false);
  const api = useApi();
  const navegar = useNavigate();
  const { data: sessao } = useSessao();
  const { data: avisos } = useAvisos();
  const { caminho, busca } = useRouterState({ select: s => ({ caminho: s.location.pathname, busca: s.location.searchStr }) });
  const ciencia = (avisos ?? []).filter(a => a.ciencia.some(c => c.pessoa === sessao?.pessoa.id && !c.em)).length;
  const blocos = lugares(caminho, busca, ciencia);

  const aberto = blocos.flatMap(b => b.itens).find(e => e.aberto);
  const aba = [aberto?.filhos?.find(f => f.atual)?.rot, aberto?.rot].filter(Boolean).join(', ');
  useEffect(() => { document.title = aba ? `${aba} | Docs` : 'Docs | NeuroDynamics'; }, [aba]);

  return (
    <CascaNro sistema="docs" nome="Docs" caminho={caminho} blocos={blocos} pe={['inicio', 'acervo', 'mudancas', 'qualidade', 'midia']}
      pessoa={sessao ? { nome: sessao.pessoa.nome } : null} papel={sessao?.pessoa.papel}
      itensConta={sessao?.podeTrocar ? [{ texto: 'Trocar pessoa', detalhe: 'Só na demonstração', icone: 'pessoas', fazer: () => setTroca(true) }] : []}
      busca={{ rotulo: 'Buscar documento, registro ou mídia', janela: fechar => <Busca blocos={blocos} onFechar={fechar} /> }}
      rodape={api.nome === 'Demonstração' && <span>Demonstração, dados fictícios</span>}>
      <Outlet />
      <TrocarPessoa aberto={troca} aoFechar={() => setTroca(false)} />
    </CascaNro>
  );

  function Busca({ blocos: b, onFechar }: { blocos: typeof blocos; onFechar: () => void }) {
    const [texto, setTexto] = useState('');
    const termo = texto.trim();
    const { data, isFetching } = useQuery({ queryKey: ['busca', termo], queryFn: () => api.buscar(termo), enabled: termo.length > 1 });
    const telas = b.flatMap(x => x.itens).flatMap(e => [{ titulo: e.rot, n: e.n, para: e.href }, ...(e.filhos ?? []).map(f => ({ titulo: f.rot, sub: e.rot, n: e.n, para: f.href }))]);
    return (
      <Paleta exemplo="Código, título ou tela" vazio={{ titulo: 'Nada com esse nome', texto: 'Tente o código (NRO-PRO-004-2) ou uma palavra do título.' }}
        aoEscrever={setTexto} buscando={isFetching} onFechar={onFechar} aoAbrir={para => void navegar({ href: para })}
        procurar={q => [
          { rotulo: 'Acervo', itens: q.trim().length > 1 ? (data ?? []).slice(0, 8).map(i => ({ titulo: i.titulo, sub: i.codigo, n: 'documento' as const, para: `/acervo/${i.codigo}` })) : [] },
          { rotulo: 'Ir para', itens: q.trim() ? melhores(q, telas, t => [t.titulo], t => t) : telas.filter(t => !('sub' in t)) },
        ]} />
    );
  }
}
