/** Chamadas da area do afiliado (funcoes do banco; so usuario logado). */
import { getSupabaseAuth } from './supabaseAuth';

export interface RegrasAfiliado {
  pct_padrao: number;
  pct_virejogo: number;
  /** maior percentual que um produto paga (o padrão da loja) */
  pct_maximo: number;
  /** taxa da loja nos produtos de criadores parceiros (descontada antes da comissão) */
  taxa_loja: number;
  dias_retencao: number;
  saque_minimo: number;
}

export interface CadastroAfiliado {
  codigo: string;
  nome: string;
  email: string;
  pix_chave: string | null;
  status: 'ativo' | 'bloqueado';
  criado_em: string;
}

export type StatusComissao = 'retida' | 'disponivel' | 'em_saque' | 'paga' | 'cancelada';

export interface ComissaoAfiliado {
  id: number;
  criado_em: string;
  produto: string;
  valor_base: number;
  percentual: number;
  valor: number;
  libera_em: string;
  status: StatusComissao;
}

export interface SaqueAfiliado {
  id: number;
  valor: number;
  status: 'pendente' | 'pago' | 'recusado';
  criado_em: string;
  resolvido_em: string | null;
}

/** Produto que paga comissão, com o ganho do afiliado por venda. */
export interface ProdutoAfiliado {
  id: number;
  titulo: string;
  preco: number;
  percentual: number;
  ganho: number;
}

export interface PainelAfiliado {
  regras: RegrasAfiliado;
  cadastro: CadastroAfiliado | null;
  resumo: { retido: number; disponivel: number; em_saque: number; pago: number; vendas: number };
  comissoes: ComissaoAfiliado[];
  saques: SaqueAfiliado[];
  produtos: ProdutoAfiliado[];
}

function num(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === 'object' ? (v as Obj) : {});

/** Postgres devolve numeric como numero ou texto: normaliza tudo para number. */
export function normalizarPainel(raw: unknown): PainelAfiliado {
  const r = obj(raw);
  const regras = obj(r.regras);
  const resumo = obj(r.resumo);
  return {
    regras: {
      pct_padrao: num(regras.pct_padrao),
      pct_virejogo: num(regras.pct_virejogo),
      // bancos antes da migração 07 não mandam estes dois
      pct_maximo: num(regras.pct_maximo ?? regras.pct_padrao),
      taxa_loja: num(regras.taxa_loja ?? 15),
      dias_retencao: num(regras.dias_retencao),
      saque_minimo: num(regras.saque_minimo),
    },
    cadastro: r.cadastro ? (r.cadastro as CadastroAfiliado) : null,
    resumo: {
      retido: num(resumo.retido),
      disponivel: num(resumo.disponivel),
      em_saque: num(resumo.em_saque),
      pago: num(resumo.pago),
      vendas: num(resumo.vendas),
    },
    comissoes: (Array.isArray(r.comissoes) ? r.comissoes : []).map((c) => {
      const o = obj(c);
      return { ...(o as unknown as ComissaoAfiliado), valor: num(o.valor), valor_base: num(o.valor_base), percentual: num(o.percentual) };
    }),
    saques: (Array.isArray(r.saques) ? r.saques : []).map((x) => {
      const o = obj(x);
      return { ...(o as unknown as SaqueAfiliado), valor: num(o.valor) };
    }),
    produtos: (Array.isArray(r.produtos) ? r.produtos : []).map((x) => {
      const o = obj(x);
      return { id: num(o.id), titulo: String(o.titulo ?? ''), preco: num(o.preco), percentual: num(o.percentual), ganho: num(o.ganho) };
    }),
  };
}

async function rpc(nome: string, args?: Record<string, unknown>): Promise<PainelAfiliado> {
  const { data, error } = await getSupabaseAuth().rpc(nome, args);
  if (error) throw error;
  return normalizarPainel(data);
}

export const afiliadoApi = {
  painel: () => rpc('afiliado_painel'),
  cadastrar: (nome: string, codigo: string, pix: string, aceite: boolean) =>
    rpc('afiliado_cadastrar', { p_nome: nome, p_codigo: codigo, p_pix: pix, p_aceite: aceite }),
  pedirSaque: () => rpc('afiliado_pedir_saque'),
};
