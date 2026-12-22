import { Percent } from 'lucide-react';
import { Link } from 'wouter';
import { useComissao } from '@/hooks/useComissao';
import { formatBRL } from '@/lib/format';
import { discountPercent } from '@/lib/format';
import { RatingSummaryInline } from '@/components/ui/Stars';
import type { GrupoNoCard, Product, RatingSummary } from '@/types';
import { ClassificacaoBadge, TipoBadge } from './Badges';
import { PlataformasBadges } from './ComoVoceRecebe';
import { PriceBlock } from './PriceBlock';
import { ProductImage } from './ProductImage';

/** Card de um app com varios planos: "a partir de R$ X/mes" e quantos planos ha. */
export function PrecoAPartir({ grupo, className }: { grupo: GrupoNoCard; className?: string }) {
  return (
    <div className={className}>
      <p className="text-[11px] font-semibold text-ink-muted">a partir de</p>
      <p className="flex items-baseline gap-1">
        <span className="text-lg font-extrabold tracking-tight text-ink">{formatBRL(grupo.aPartirMes)}</span>
        <span className="text-xs font-semibold text-ink-muted">/mês</span>
      </p>
      <p className="text-[11px] text-ink-muted">{grupo.qtdPlanos} planos: mensal ou anual</p>
    </div>
  );
}

export function ProductCard({ product, rating }: { product: Product; rating?: RatingSummary }) {
  const pct = discountPercent(product.price, product.originalPrice);
  const comissao = useComissao(product.id);
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-surface-line bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card-hover focus-within:ring-2 focus-within:ring-brand-500">
      <div className="relative aspect-[4/5] overflow-hidden bg-surface-alt">
        <ProductImage
          src={product.imageUrl}
          alt={`Capa de ${product.title}`}
          tipo={product.tipo}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {/* App com planos: a capa traz a marca no canto; o selo "L" cobria a logo */}
        {!product.grupo && (
          <div className="absolute left-2 top-2">
            <ClassificacaoBadge value={product.classificacao} />
          </div>
        )}
        {pct > 0 && (
          <span className="absolute right-2 top-2 rounded-md bg-accent-500 px-2 py-1 text-xs font-extrabold text-ink shadow-sm">
            -{pct}%
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-ink-muted">{product.category}</span>
          <TipoBadge tipo={product.tipo} className="shrink-0" />
        </div>

        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-5 text-ink sm:text-[15px]">
          {/* O link cobre o card inteiro (after:absolute) mantendo um unico alvo de foco por card */}
          <Link
            href={`/produto/${product.id}`}
            className="outline-none after:absolute after:inset-0 after:content-[''] group-hover:text-brand-700"
          >
            {product.title}
          </Link>
        </h3>

        <p className="truncate text-xs text-ink-muted">{product.author ? `Por ${product.author}` : 'Autor não informado'}</p>

        <RatingSummaryInline average={rating?.average ?? 0} count={rating?.count ?? 0} />

        {product.entrega !== 'pdf' && <PlataformasBadges plataformas={product.plataformas} />}

        <div className="mt-auto pt-2">
          {product.grupo ? (
            <PrecoAPartir grupo={product.grupo} />
          ) : (
            <PriceBlock price={product.price} originalPrice={product.originalPrice} showBadge={false} />
          )}
          {comissao && comissao.percentual > 0 && (
            <p className="mt-2 flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-semibold leading-4 text-emerald-800 sm:text-xs">
              <Percent aria-hidden="true" className="h-3 w-3 shrink-0" />
              <span>
                Indique e ganhe <span className="whitespace-nowrap">{formatBRL(comissao.ganho)}</span>{' '}
                <span className="whitespace-nowrap font-medium text-emerald-700">({comissao.percentual.toLocaleString('pt-BR')}%)</span>
              </span>
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
