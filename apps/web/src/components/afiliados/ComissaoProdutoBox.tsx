import { ArrowRight, Percent } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import { buscarComissoes, contaComissao, type ComissaoProduto } from '@/lib/comissoes';
import { formatBRL } from '@/lib/format';

/**
 * Página do produto: quanto este produto paga a quem indica, com a conta aberta.
 * Se a consulta falhar, não mostra nada (a compra nunca depende disso).
 */
export function ComissaoProdutoBox({ produtoId }: { produtoId: number }) {
  const [c, setC] = useState<ComissaoProduto | null>(null);

  useEffect(() => {
    let vivo = true;
    setC(null);
    void buscarComissoes([produtoId]).then((lista) => {
      if (vivo) setC(lista?.find((x) => x.produtoId === produtoId) ?? null);
    });
    return () => {
      vivo = false;
    };
  }, [produtoId]);

  if (!c) return null;

  if (c.percentual <= 0) {
    return (
      <p className="mt-4 flex items-start gap-2 rounded-xl border border-surface-line bg-surface px-4 py-3 text-xs leading-5 text-ink-muted">
        <Percent aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Este produto não paga comissão a afiliados: o criador escolheu não participar do programa.
      </p>
    );
  }

  return (
    <section aria-labelledby="comissao-titulo" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3">
      <h2 id="comissao-titulo" className="flex items-center gap-2 text-sm font-bold text-ink">
        <Percent aria-hidden="true" className="h-4 w-4 text-emerald-700" />
        Indique e ganhe {formatBRL(c.ganho)} por venda
      </h2>
      <p className="mt-1 text-xs leading-5 text-ink-muted">
        <span className="sr-only">Como é calculado: </span>
        {contaComissao(c)}
        {c.taxaLoja > 0 ? ' (o criador escolhe o percentual).' : '.'} Vale para compras feitas pelo seu link, pelo preço de
        vitrine.
      </p>
      <Link
        href="/afiliados"
        className="mt-2 inline-flex items-center gap-1 rounded text-sm font-semibold text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        Quero indicar <ArrowRight aria-hidden="true" className="h-4 w-4" />
      </Link>
    </section>
  );
}
