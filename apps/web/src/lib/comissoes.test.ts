import { describe, expect, it } from 'vitest';
import { contaComissao, normalizarComissoes, type ComissaoProduto } from './comissoes';

describe('comissões públicas', () => {
  const linhas = [
    { produto_id: 20, titulo: 'Livro da Ana', tipo: 'ebook', preco: '10', taxa_loja: '15.00', percentual: '20.00', ganho: '1.70' },
    { produto_id: 10, titulo: 'Ebook do Leal', tipo: 'ebook', preco: 29.9, taxa_loja: 0, percentual: 30, ganho: 8.97 },
    { produto_id: 21, titulo: 'Outro', tipo: 'ebook', preco: 20, taxa_loja: 15, percentual: 0, ganho: 0 },
    { produto_id: 99, titulo: 'Interno', tipo: 'ebook', preco: 1, taxa_loja: 0, percentual: 30, ganho: 0.3 },
  ];

  it('normaliza números e esconde produto interno', () => {
    const l = normalizarComissoes(linhas);
    expect(l.map((c) => c.produtoId)).toEqual([20, 10, 21]);
    expect(l[0]).toMatchObject({ preco: 10, taxaLoja: 15, percentual: 20, ganho: 1.7 });
  });

  it('mostra a conta aberta', () => {
    const [ana, leal, outro] = normalizarComissoes(linhas) as [ComissaoProduto, ComissaoProduto, ComissaoProduto];
    expect(contaComissao(ana)).toBe('R$ 10,00 − taxa da loja 15% = R$ 8,50 × 20% = R$ 1,70');
    expect(contaComissao(leal)).toBe('30% de R$ 29,90 = R$ 8,97');
    expect(contaComissao(outro)).toBe('Este produto não paga comissão a afiliados.');
  });

  it('aguenta resposta vazia ou estranha', () => {
    expect(normalizarComissoes(null)).toEqual([]);
    expect(normalizarComissoes([{ produto_id: 'x' }])).toEqual([]);
  });
});
