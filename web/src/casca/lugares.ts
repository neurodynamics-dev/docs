import type { Bloco, Espaco, Filho } from '../nro';

/* Os lugares do Docs: o que o menu, a barra de baixo do celular e a busca
   mostram. O endereço diz onde a pessoa está. */

type Def = [rotulo: string, href: string, casa?: RegExp];

const filhos = (defs: Def[], url: string, caminho: string): Filho[] => defs.map(([rot, href, casa]) => ({
  rot, href, atual: casa ? casa.test(url) : href.includes('?') ? url === href : caminho === href || caminho.startsWith(`${href}/`),
}));

export function lugares(caminho: string, busca: string, ciencia: number): Bloco[] {
  const url = caminho + busca, em = (p: string) => caminho === p || caminho.startsWith(`${p}/`);
  const lugar = (k: string, rot: string, n: Espaco['n'], href: string, prefixo: string, defs?: Def[], nomeDosFilhos?: string): Espaco =>
    ({ k, rot, n, href, aberto: prefixo === '/' ? caminho === '/' : em(prefixo), filhos: defs && filhos(defs, url, caminho), nomeDosFilhos });
  return [
    { nome: 'Meu dia', itens: [
      lugar('inicio', 'Início', 'inicio', '/', '/'),
      { ...lugar('avisos', 'Avisos', 'megafone', '/avisos', '/avisos'), conta: ciencia },
    ] },
    { nome: 'Documentos', itens: [
      lugar('acervo', 'Acervo', 'pasta', '/acervo', '/acervo', [
        ['Documentos controlados', '/acervo?natureza=controlado'], ['Registros', '/acervo?natureza=registro'], ['Não controlados', '/acervo?natureza=nao-controlado'],
        ['Mídia catalogada', '/acervo?natureza=midia'], ['Externos', '/acervo?natureza=externo'],
      ], 'Naturezas'),
      lugar('mudancas', 'Mudanças', 'ramo', '/mudancas/ordens', '/mudancas', [
        ['Change Requests', '/mudancas/pedidos'], ['Change Orders', '/mudancas/ordens'], ['Deviations', '/mudancas/desvios'],
      ], 'Mudanças'),
      { ...lugar('qualidade', 'Qualidade', 'escudo', '/qualidade', '/qualidade', [
        ['Painel', '/qualidade?aba=painel', /^\/qualidade(\?aba=painel)?$/], ['Nonconformances', '/qualidade?aba=rnc'], ['Corrective actions', '/qualidade?aba=capa'],
        ['Cópias controladas', '/qualidade?aba=copias'], ['Revisões periódicas', '/qualidade?aba=revisoes'],
      ], 'Qualidade') },
      lugar('midia', 'Mídia', 'galeria', '/midia', '/midia', [
        ['Pastas de mídia', '/midia', /^\/midia(\/PAS-.*)?(\?.*)?$/], ['Autorizações de imagem', '/midia/autorizacoes'],
      ], 'Mídia'),
      lugar('projetos', 'Projetos', 'projetos', '/projetos/nebula', '/projetos', [
        ['Nebula', '/projetos/nebula'], ['Calima', '/projetos/calima'], ['Órion', '/projetos/orion'], ['Opalina', '/projetos/opalina'],
      ], 'Projetos'),
    ] },
    { nome: 'Gestão', itens: [
      lugar('series', 'Séries e espaços', 'ajustes', '/gestao/series', '/gestao/series'),
      lugar('pessoas', 'Pessoas e funções', 'pessoas', '/gestao/pessoas', '/gestao/pessoas'),
    ] },
  ];
}
