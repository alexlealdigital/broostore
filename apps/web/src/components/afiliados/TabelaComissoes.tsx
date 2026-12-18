import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import { Button } from '@/components/ui/Button';
import { buscarComissoes, contaComissao, type ComissaoProduto } from '@/lib/comissoes';
import { formatBRL } from '@/lib/format';

const PRIMEIROS = 8;

/** Página de afiliados: quanto cada produto paga, aberto para quem ainda não se cadastrou. */
export function TabelaComissoes() {
  const [lista, setLista] = useState<ComissaoProduto[] | null>(null);
  const [todos, setTodos] = useState(false);

  useEffect(() => {
    let vivo = true;
    void buscarComissoes().then((l) => vivo && setLista(l));
    return () => {
      vivo = false;
    };
  }, []);

  if (!lista || lista.length === 0) return null;
  const pagam = lista.filter((c) => c.percentual > 0);
  const naoPagam = lista.length - pagam.length;
  const visiveis = todos ? pagam : pagam.slice(0, PRIMEIROS);

  return (
    <section aria-labelledby="tabela-comissoes" className="mt-8 rounded-2xl border border-surface-line bg-white p-5 shadow-card sm:p-6">
      <h2 id="tabela-comissoes" className="text-lg font-bold text-ink">
        Quanto cada produto paga
      </h2>
      <p className="mt-1 text-sm leading-6 text-ink-muted">
        Valor por venda feita pelo seu link, pelo preço de vitrine. Nos produtos de criadores parceiros, a comissão é calculada depois da
        taxa da loja, e o percentual é o criador quem escolhe.
      </p>

      <ul className="mt-4 divide-y divide-surface-line">
        {visiveis.map((c) => (
          <li key={c.produtoId} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0">
              <Link
                href={`/produto/${c.produtoId}`}
                className="line-clamp-2 rounded text-sm font-semibold text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                {c.titulo}
              </Link>
              <p className="mt-0.5 text-xs text-ink-muted">{contaComissao(c)}</p>
            </div>
            <p className="shrink-0 text-right">
              <span className="block whitespace-nowrap text-sm font-bold text-emerald-700">{formatBRL(c.ganho)}</span>
              <span className="block text-xs text-ink-muted">{c.percentual.toLocaleString('pt-BR')}%</span>
            </p>
          </li>
        ))}
      </ul>

      {pagam.length > PRIMEIROS && (
        <Button variant="ghost" className="mt-2 w-full" onClick={() => setTodos((v) => !v)}>
          {todos ? 'Mostrar menos' : `Ver todos (${pagam.length})`}
        </Button>
      )}
      {naoPagam > 0 && (
        <p className="mt-3 text-xs text-ink-muted">
          {naoPagam === 1 ? '1 produto não participa' : `${naoPagam} produtos não participam`} do programa, por escolha do criador. A página
          de cada produto mostra se ele paga comissão.
        </p>
      )}
    </section>
  );
}
