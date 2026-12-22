import { describe, expect, it } from 'vitest';
import { normalizeProduct } from './products';
import { agruparPlanos, economiaPct, grupoDoProduto, planosAVenda, valorPorMes } from './planos';
import type { Product, ProductRow } from '@/types';

const prod = (row: Partial<ProductRow> & { id: number }): Product =>
  normalizeProduct({ title: 'x', price: 10, tipo: 'assinatura', ...row } as ProductRow)!;

const mensal = prod({ id: 101, title: 'BrooStock · Plano Mensal', price: 39.9 });
const anual = prod({ id: 102, title: 'BrooStock · Plano Anual', price: 358.8, original_price: 478.8 });
const livro = prod({ id: 7, title: 'Livro', price: 29.9, tipo: 'ebook' });

describe('planos do mesmo app', () => {
  it('junta Mensal e Anual num card so, no lugar do primeiro, com o menor valor por mes', () => {
    const out = agruparPlanos([anual, livro, mensal]);
    expect(out.map((p) => p.id)).toEqual([102, 7]);
    const card = out[0]!;
    expect(card.title).toBe('BrooStock');
    expect(card.imageUrl).toBe('/capas/broostock.webp');
    expect(card.originalPrice).toBeNull();
    expect(card.grupo).toEqual({ chave: 'broostock', nome: 'BrooStock', aPartirMes: 29.9, qtdPlanos: 2 });
  });

  it('com um plano so a venda, ele aparece como produto normal', () => {
    const out = agruparPlanos([mensal, livro]);
    expect(out[0]).toBe(mensal);
    expect(out[0]!.grupo).toBeUndefined();
  });

  it('planos a venda na ordem da definicao, com valor por mes e economia', () => {
    const g = grupoDoProduto(102)!;
    const planos = planosAVenda(g, [anual, mensal]);
    expect(planos.map((p) => [p.def.nome, p.porMes])).toEqual([
      ['Mensal', 39.9],
      ['Anual', 29.9],
    ]);
    expect(economiaPct(planos[1]!, planos)).toBe(25);
    expect(economiaPct(planos[0]!, planos)).toBe(0);
  });

  it('valor por mes arredonda em centavos e produto fora de grupo nao tem grupo', () => {
    expect(valorPorMes(100, 12)).toBe(8.33);
    expect(grupoDoProduto(7)).toBeNull();
  });
});
