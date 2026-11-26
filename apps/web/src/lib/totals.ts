/**
 * Resumo de valores exibido no checkout. O navegador so SOMA o que o servidor devolveu
 * (preco do produto e calculo do cupom): a cobranca real e recalculada no servidor.
 */
import type { CupomCalculo } from '@/types';

export interface Totals {
  /** preco de tabela do produto */
  price: number;
  /** desconto de cupom (>= 0) */
  discount: number;
  /** produto ja com desconto */
  subtotal: number;
  total: number;
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function computeTotals(price: number, calculo: CupomCalculo | null): Totals {
  const subtotal = round2(calculo ? Math.max(0, calculo.valor_final) : price);
  const discount = calculo ? Math.max(0, round2(price - subtotal)) : 0;
  return { price, discount, subtotal, total: subtotal };
}
