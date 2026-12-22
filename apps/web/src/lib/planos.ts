/**
 * Planos de um mesmo app (ex.: BrooStock Mensal e Anual) aparecem na loja como UM produto.
 * Cada plano continua sendo um produto proprio no banco (id, preco, checkout e comissao);
 * aqui so se decide como mostrar: um card so, com "a partir de R$ X/mes", e na pagina do
 * produto a escolha do plano. Plano novo = uma linha em GRUPOS_PLANOS.
 */
import type { GrupoNoCard, Product } from '@/types';

export type { GrupoNoCard };

export interface PlanoDef {
  id: number;
  /** "Mensal", "Anual" */
  nome: string;
  /** meses cobertos por uma cobranca (1 = mensal, 12 = anual) */
  meses: number;
  /** frase curta sob o nome, na escolha do plano */
  detalhe: string;
}

export interface GrupoPlanosDef {
  chave: string;
  /** nome do app no card e no titulo da pagina */
  nome: string;
  /** capa neutra (sem o nome de um plano) para o card do grupo */
  capa: string;
  /** plano que o card abre e que vem marcado na pagina */
  padrao: number;
  planos: PlanoDef[];
}

export const GRUPOS_PLANOS: GrupoPlanosDef[] = [
  {
    chave: 'broostock',
    nome: 'BrooStock',
    capa: '/capas/broostock.webp',
    padrao: 102,
    planos: [
      { id: 101, nome: 'Mensal', meses: 1, detalhe: 'Renova todo mês. Cancele quando quiser.' },
      { id: 102, nome: 'Anual', meses: 12, detalhe: 'Uma cobrança por 12 meses, parcelável no cartão.' },
    ],
  },
];

export function grupoDoProduto(id: number): GrupoPlanosDef | null {
  return GRUPOS_PLANOS.find((g) => g.planos.some((p) => p.id === id)) ?? null;
}

export function valorPorMes(price: number, meses: number): number {
  return meses > 0 ? Math.round((price / meses) * 100) / 100 : price;
}

export interface PlanoAVenda {
  def: PlanoDef;
  product: Product;
  porMes: number;
}

/** Planos do grupo que estao a venda (visiveis no catalogo), na ordem da definicao. */
export function planosAVenda(grupo: GrupoPlanosDef, todos: Product[]): PlanoAVenda[] {
  const out: PlanoAVenda[] = [];
  for (const def of grupo.planos) {
    const product = todos.find((p) => p.id === def.id);
    if (product) out.push({ def, product, porMes: valorPorMes(product.price, def.meses) });
  }
  return out;
}

/** Economia do plano em relacao ao mais caro por mes, em % inteiro (0 se nao houver). */
export function economiaPct(plano: PlanoAVenda, todos: PlanoAVenda[]): number {
  const maior = Math.max(...todos.map((p) => p.porMes));
  if (!(maior > 0) || plano.porMes >= maior) return 0;
  return Math.round((1 - plano.porMes / maior) * 100);
}

/**
 * Junta os planos de cada grupo num produto so, no lugar onde o primeiro plano aparecia.
 * O produto que fica e o plano padrao (ou o primeiro a venda), com titulo e capa do grupo
 * e o resumo em `grupo`. Grupo com um plano so a venda continua aparecendo como produto normal.
 */
export function agruparPlanos(products: Product[]): Product[] {
  const out: Product[] = [];
  const feitos = new Set<string>();
  for (const p of products) {
    const g = grupoDoProduto(p.id);
    if (!g) {
      out.push(p);
      continue;
    }
    if (feitos.has(g.chave)) continue;
    feitos.add(g.chave);
    const planos = planosAVenda(g, products);
    if (planos.length < 2) {
      out.push(p);
      continue;
    }
    const base = planos.find((x) => x.def.id === g.padrao)?.product ?? planos[0]!.product;
    out.push({
      ...base,
      title: g.nome,
      imageUrl: g.capa,
      originalPrice: null,
      grupo: {
        chave: g.chave,
        nome: g.nome,
        aPartirMes: Math.min(...planos.map((x) => x.porMes)),
        qtdPlanos: planos.length,
      },
    });
  }
  return out;
}
