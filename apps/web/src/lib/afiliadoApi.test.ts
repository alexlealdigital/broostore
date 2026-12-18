import { describe, expect, it } from 'vitest';
import { normalizarPainel } from './afiliadoApi';

describe('normalizarPainel', () => {
  it('converte numeric em texto e traz a lista de produtos que pagam comissão', () => {
    const p = normalizarPainel({
      regras: { pct_padrao: '30.00', pct_virejogo: '20.00', pct_maximo: '30.00', taxa_loja: '15.00', dias_retencao: 7, saque_minimo: '50.00' },
      cadastro: null,
      resumo: { retido: '0', disponivel: '1.70', em_saque: 0, pago: 0, vendas: 1 },
      comissoes: [],
      saques: [],
      produtos: [{ id: 20, titulo: 'Livro da Ana', preco: '10', percentual: '20.00', ganho: '1.70' }],
    });
    expect(p.regras.taxa_loja).toBe(15);
    expect(p.regras.pct_maximo).toBe(30);
    expect(p.produtos).toEqual([{ id: 20, titulo: 'Livro da Ana', preco: 10, percentual: 20, ganho: 1.7 }]);
  });

  it('funciona com o banco antigo (sem pct_maximo, taxa_loja e produtos)', () => {
    const p = normalizarPainel({ regras: { pct_padrao: 30, pct_virejogo: 20, dias_retencao: 7, saque_minimo: 50 } });
    expect(p.regras.pct_maximo).toBe(30);
    expect(p.regras.taxa_loja).toBe(15);
    expect(p.produtos).toEqual([]);
  });
});
