import { beforeEach, describe, expect, it } from 'vitest';
import { SimuladaApi } from '../api/simulada/SimuladaApi';
import type { Item, Pessoa } from '../dominio/tipos';
import { montarMapa, ordemParaJuntar } from '../dominio/mapa';

/* O mapa das mudanças e a triagem que ele oferece. */

let api: SimuladaApi;
let pessoas: Pessoa[];
let itens: Item[];

beforeEach(async () => {
  api = new SimuladaApi(null, false);
  pessoas = await api.pessoas();
  itens = (await api.acervo({})).itens;
});

async function mapa() {
  const [pedidos, ordens, { pessoa: eu }] = await Promise.all([api.pedidos(), api.ordens(), api.sessao()]);
  return montarMapa({ pedidos, ordens, eu, agora: api.agora(), pessoa: id => pessoas.find(p => p.id === id), item: c => itens.find(i => i.codigo === c) });
}

describe('mapa das mudanças', () => {
  it('o Change Request e a CO que ele origina são um ramo só, na ordem em que abriram', async () => {
    const m = await mapa();
    expect(m.ramos.map(r => r.id)).toEqual(['CO-0040', 'CO-0042', 'CO-0041', 'CO-0043', 'CO-0045', 'CR-0119', 'CO-0044', 'CR-0121']);
    expect(m.historico.filter(p => p.ramo === 'CO-0042').at(-1)).toMatchObject({ tipo: 'inicio', titulo: 'Confirmação da intenção em duas janelas antes do disparo', ato: { rotulo: 'Abriu CR' } });
  });

  it('acima da linha: a triagem e as CO com assinatura pendente, da mais antiga à mais nova', async () => {
    const m = await mapa();
    expect(m.espera.map(e => e.id)).toEqual(['CO-0042', 'CO-0041', 'CO-0043', 'CR-0119', 'CR-0121']);
    expect(m.espera[0]!.sub).toBe('Falta a aprovação: Qualidade e CCB.');
    expect(m.espera[2]!.sub).toBe('Falta o parecer: Reviewer.');
  });

  it('a decisão é de quem está na sessão', async () => {
    await api.trocarPessoa('ana');
    expect((await mapa()).espera.filter(e => e.principal).map(e => e.id)).toEqual(['CO-0042', 'CR-0119', 'CR-0121']);
    await api.trocarPessoa('elisa');
    expect((await mapa()).espera.filter(e => e.principal).map(e => e.id)).toEqual(['CO-0042']);
  });

  it('o release volta ao tronco, e o check-out deixa o ramo vivo', async () => {
    const m = await mapa();
    expect(m.historico.find(p => p.tipo === 'entra')?.ramo).toBe('CO-0040');
    expect(m.ramos.filter(r => r.vivo).map(r => r.id)).toEqual(['CO-0044']);
    expect(m.editando).toEqual(['diego']);
  });

  it('cada ramo nasce uma vez, e nada vem depois do nascimento', async () => {
    const m = await mapa();
    for (const r of m.ramos) {
      const pontos = m.historico.filter(p => p.ramo === r.id);
      expect(pontos.filter(p => p.tipo === 'inicio')).toHaveLength(1);
      expect(pontos.at(-1)!.tipo).toBe('inicio');
    }
  });
});

describe('triagem do Change Request', () => {
  it('somente a Qualidade ou o Owner do item', async () => {
    await api.trocarPessoa('elisa');
    await expect(api.triarPedido('CR-0121', { decisao: 'aceitar' })).rejects.toThrow('Triagem somente pela Qualidade ou pelo Owner do item.');
  });

  it('aceitar abre a CO com a cópia de trabalho de cada item, e o ramo segue nela', async () => {
    await api.trocarPessoa('ana');
    const p = await api.triarPedido('CR-0119', { decisao: 'aceitar' });
    expect(p).toMatchObject({ estado: 'aceito', ordem: 'CO-0046', decisao: { pessoa: 'ana' } });
    const o = await api.ordem('CO-0046');
    expect(o).toMatchObject({ estado: 'em-preparacao', dona: 'diego', itens: [{ codigo: 'NRO-PRO-015', de: 'F', para: 'G' }] });
    expect(o.aprovacoes.map(a => a.funcao)).toEqual(['revisor', 'dona', 'qualidade']);
    const { revisoes, item } = await api.item('NRO-PRO-015');
    expect(revisoes[0]).toMatchObject({ letra: 'G', proposta: true, ordem: 'CO-0046' });
    expect(item).toMatchObject({ revisao: 'F', emOrdem: 'CO-0046', revisaoProposta: 'G' });
    const m = await mapa();
    expect(m.espera.map(e => e.id)).not.toContain('CR-0119');
    expect(m.historico.filter(x => x.ramo === 'CO-0046').map(x => x.tipo)).toEqual(['ato', 'inicio']);
    await expect(api.triarPedido('CR-0119', { decisao: 'aceitar' })).rejects.toThrow('CR-0119 já decidido.');
  });

  it('juntar leva o pedido para a CO em Draft que já altera o item, sem repetir item', async () => {
    const [pedidos, ordens] = await Promise.all([api.pedidos(), api.ordens()]);
    expect(ordemParaJuntar(pedidos.find(p => p.codigo === 'CR-0121')!, ordens)?.codigo).toBe('CO-0044');
    expect(ordemParaJuntar(pedidos.find(p => p.codigo === 'CR-0119')!, ordens)).toBeUndefined();
    await api.trocarPessoa('ana');
    expect(await api.triarPedido('CR-0121', { decisao: 'juntar', ordem: 'CO-0044' })).toMatchObject({ estado: 'juntado', ordem: 'CO-0044' });
    const o = await api.ordem('CO-0044');
    expect(o.itens).toHaveLength(2);
    expect(o.origem).toContain('CR-0121');
    await expect(api.triarPedido('CR-0119', { decisao: 'juntar', ordem: 'CO-0042' })).rejects.toThrow('CO-0042: Change Request novo somente em Draft e sem lock.');
  });

  it('recusar exige motivo, e o ramo termina sem entrar no tronco', async () => {
    await api.trocarPessoa('ana');
    await expect(api.triarPedido('CR-0119', { decisao: 'recusar', motivo: 'não' })).rejects.toThrow('mínimo de 10 caracteres');
    const p = await api.triarPedido('CR-0119', { decisao: 'recusar', motivo: 'Já previsto na Rev. F.' });
    expect(p).toMatchObject({ estado: 'recusado', decisao: { motivo: 'Já previsto na Rev. F.' } });
    expect((await mapa()).historico.find(x => x.ramo === 'CR-0119' && x.tipo === 'fim')?.titulo).toBe('Já previsto na Rev. F.');
  });
});
