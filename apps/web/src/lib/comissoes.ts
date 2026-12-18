/**
 * Comissão de afiliado de cada produto, pública (funcao afl_comissoes_publicas no banco).
 * Regra: loja tira a taxa dela do preço, o afiliado recebe o percentual do que sobra.
 * Produtos da loja têm taxa 0; os de criadores, a taxa da loja e o percentual que o criador escolheu.
 */
import { formatBRL, toNumber } from './format';
import { isVisible } from './products';
import { getSupabase } from './supabase';

export interface ComissaoProduto {
  produtoId: number;
  titulo: string;
  preco: number;
  taxaLoja: number;
  percentual: number;
  ganho: number;
}

type Linha = Record<string, unknown>;

export function normalizarComissoes(rows: unknown): ComissaoProduto[] {
  const out: ComissaoProduto[] = [];
  for (const r of Array.isArray(rows) ? (rows as Linha[]) : []) {
    const id = Number(r?.produto_id);
    if (!Number.isFinite(id)) continue;
    if (!isVisible({ id, active: true, tipo: typeof r.tipo === 'string' ? r.tipo : null })) continue;
    out.push({
      produtoId: id,
      titulo: typeof r.titulo === 'string' && r.titulo.trim() ? r.titulo.trim() : `Produto #${id}`,
      preco: toNumber(r.preco) ?? 0,
      taxaLoja: toNumber(r.taxa_loja) ?? 0,
      percentual: toNumber(r.percentual) ?? 0,
      ganho: toNumber(r.ganho) ?? 0,
    });
  }
  return out;
}

const pct = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;

/** A conta por extenso, para o afiliado conferir: "R$ 10,00 − taxa da loja 15% = R$ 8,50 × 20% = R$ 1,70". */
export function contaComissao(c: ComissaoProduto): string {
  if (c.percentual <= 0) return 'Este produto não paga comissão a afiliados.';
  if (c.taxaLoja <= 0) return `${pct(c.percentual)} de ${formatBRL(c.preco)} = ${formatBRL(c.ganho)}`;
  const base = Math.round(c.preco * (100 - c.taxaLoja)) / 100;
  return `${formatBRL(c.preco)} − taxa da loja ${pct(c.taxaLoja)} = ${formatBRL(base)} × ${pct(c.percentual)} = ${formatBRL(c.ganho)}`;
}

/** Busca as comissões (de alguns produtos ou de todos). Em erro, devolve null: a tela só esconde o quadro. */
export async function buscarComissoes(ids?: number[]): Promise<ComissaoProduto[] | null> {
  try {
    const { data, error } = await getSupabase().rpc('afl_comissoes_publicas', ids ? { p_ids: ids } : {});
    if (error) return null;
    return normalizarComissoes(data);
  } catch {
    return null;
  }
}

/** Uma busca só por visita, compartilhada por todos os cards da vitrine. */
let todasPromessa: Promise<Map<number, ComissaoProduto> | null> | null = null;
export function comissoesDaVitrine(): Promise<Map<number, ComissaoProduto> | null> {
  if (!todasPromessa) {
    todasPromessa = buscarComissoes().then((l) => (l ? new Map(l.map((c) => [c.produtoId, c])) : null));
  }
  return todasPromessa;
}
