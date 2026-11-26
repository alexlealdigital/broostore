import { describe, expect, it } from 'vitest';
import { computeTotals } from './totals';

describe('computeTotals', () => {
  it('sem cupom', () => {
    expect(computeTotals(50, null)).toEqual({ price: 50, discount: 0, subtotal: 50, total: 50 });
  });
  it('usa o valor_final devolvido pelo servidor', () => {
    const t = computeTotals(100, { valor_original: 100, desconto: 30, valor_final: 70 });
    expect(t).toMatchObject({ discount: 30, subtotal: 70, total: 70 });
  });
  it('evita erros de ponto flutuante', () => {
    expect(computeTotals(0.3, { valor_original: 0.3, desconto: 0.1, valor_final: 0.1 + 0.1 })).toMatchObject({ discount: 0.1, total: 0.2 });
  });
  it('desconto total (valor_final 0) zera o total', () => {
    expect(computeTotals(10, { valor_original: 10, desconto: 10, valor_final: 0 }).total).toBe(0);
  });
});
