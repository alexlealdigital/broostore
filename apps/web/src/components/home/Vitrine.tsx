import { ArrowRight } from 'lucide-react';
import { Link } from 'wouter';
import { PrecoAPartir, ProductCard } from '@/components/product/ProductCard';
import { JogoVireJogoCard } from '@/components/product/JogoVireJogoCard';
import { ProductImage } from '@/components/product/ProductImage';
import { JOGOS_VIREJOGO } from '@/lib/jogosVireJogo';
import { PriceBlock } from '@/components/product/PriceBlock';
import { TipoBadge } from '@/components/product/Badges';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import type { Product, RatingSummary } from '@/types';

/** O destaque da vitrine: capa grande, descrição e preço. Com catálogo pequeno, é o que evita a "loja vazia". */
function Destaque({ product }: { product: Product }) {
  return (
    <article className="group relative grid overflow-hidden rounded-3xl border border-surface-line bg-white shadow-card sm:grid-cols-[minmax(0,15rem)_1fr]">
      <div className="relative bg-broo-creme p-4 sm:p-5">
        <ProductImage src={product.imageUrl} alt={`Capa de ${product.title}`} tipo={product.tipo} className="mx-auto aspect-[4/5] w-48 rounded-xl shadow-pop sm:w-full" />
      </div>
      <div className="flex flex-col gap-3 p-5 sm:p-7">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-broo-crista/10 px-2.5 py-0.5 text-xs font-bold text-broo-crista">Em destaque</span>
          <TipoBadge tipo={product.tipo} />
        </div>
        <h3 className="text-xl font-extrabold tracking-tight text-broo-ink sm:text-2xl">
          <Link href={`/produto/${product.id}`} className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
            {product.title}
          </Link>
        </h3>
        {product.author && <p className="text-sm text-ink-muted">Por {product.author}</p>}
        {product.descricao && <p className="line-clamp-3 text-sm leading-6 text-ink-soft">{product.descricao}</p>}
        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-2">
          {product.grupo ? <PrecoAPartir grupo={product.grupo} /> : <PriceBlock price={product.price} originalPrice={product.originalPrice} />}
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-broo-crista group-hover:underline">
            Ver detalhes <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </span>
        </div>
      </div>
    </article>
  );
}

export function Vitrine({ produtos, ratings }: { produtos: Product[]; ratings: Record<string, RatingSummary> }) {
  if (produtos.length === 0) return null;
  const [principal, ...resto] = produtos;
  // um jogo do Vire Jogo abre a grade (o card leva para o virejogo.com.br)
  const grade = resto.slice(0, 8 - JOGOS_VIREJOGO.length);
  return (
    <section id="vitrine" aria-labelledby="vitrine-titulo" className="mt-14 scroll-mt-24">
      <Container>
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-broo-crista">Vitrine</p>
            <h2 id="vitrine-titulo" className="mt-1 text-2xl font-extrabold tracking-tight text-broo-ink sm:text-3xl">
              Escolhidos a dedo
            </h2>
          </div>
          <Link href="/loja" className="inline-flex shrink-0 items-center gap-1 rounded text-sm font-semibold text-broo-crista hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-broo-crista">
            Ver tudo <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>

        {principal && <Destaque product={principal} />}

        {(grade.length > 0 || JOGOS_VIREJOGO.length > 0) && (
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {JOGOS_VIREJOGO.map((j) => (
              <li key={`vj-${j.id}`}>
                <JogoVireJogoCard jogo={j} />
              </li>
            ))}
            {grade.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} rating={ratings[String(p.id)]} />
              </li>
            ))}
          </ul>
        )}

        <div className="mt-8 text-center">
          <ButtonLink href="/loja" variant="secondary" size="lg">
            Ver todos os produtos
          </ButtonLink>
        </div>
      </Container>
    </section>
  );
}
