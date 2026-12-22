import { ArrowRight, BadgeCheck, PlayCircle } from 'lucide-react';
import { Link } from 'wouter';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { ProductImage } from '@/components/product/ProductImage';
import { cn } from '@/lib/cn';
import { formatBRL } from '@/lib/format';
import type { Product } from '@/types';

const PONTOS = ['Pix ou cartão em até 12x', 'Entrega na hora, por e-mail', 'Garantia de 7 dias'];

/** Capa com preço visível: na home, quem chega vê produto e preço em segundos. */
function CapaComPreco({ product, className }: { product: Product; className?: string }) {
  return (
    <Link
      href={`/produto/${product.id}`}
      className={cn(
        'group block w-40 overflow-hidden rounded-2xl bg-broo-creme p-2 shadow-pop ring-1 ring-black/10 transition duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-broo-crista sm:w-44',
        className,
      )}
    >
      <ProductImage src={product.imageUrl} alt={`Capa de ${product.title}`} tipo={product.tipo} className="aspect-[4/5] w-full rounded-xl" />
      <span className="block px-1.5 pb-1 pt-2.5">
        <span className="line-clamp-1 text-xs font-semibold text-broo-ink">{product.title}</span>
        <span className="text-sm font-extrabold text-broo-crista">
          {product.grupo ? (
            <>
              <span className="block text-[11px] font-semibold leading-4 text-broo-ink/60">a partir de</span>
              <span className="whitespace-nowrap">
                {formatBRL(product.grupo.aPartirMes)}
                <span className="text-[11px] font-semibold">/mês</span>
              </span>
            </>
          ) : (
            formatBRL(product.price)
          )}
        </span>
      </span>
    </Link>
  );
}

export function HeroBroo({ destaques }: { destaques: Product[] }) {
  const capas = destaques.slice(0, 3);
  return (
    <section className="relative isolate overflow-hidden bg-broo-ink text-white">
      {/* brilho da crista, discreto, atrás do texto */}
      <div aria-hidden="true" className="absolute -left-32 -top-40 -z-10 h-[28rem] w-[28rem] rounded-full bg-broo-crista/20 blur-[110px]" />
      <div aria-hidden="true" className="absolute -bottom-40 right-0 -z-10 h-96 w-96 rounded-full bg-[#3b4a9a]/25 blur-[110px]" />

      <Container className="grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.1fr_1fr] lg:py-24">
        <div>
          <div className="flex items-center gap-3">
            <img src="/broo-icone.svg" alt="" width={44} height={44} className="h-11 w-11 animate-acordar rounded-xl" />
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-broo-creme/70">A loja dos criadores brasileiros</p>
          </div>
          <h1 className="mt-6 text-[2.1rem] font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]">
            Ebooks, apps e jogos.
            <span className="block text-broo-crista-2">Na sua mão em segundos.</span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-broo-creme/75 sm:text-lg">
            Compre direto de quem cria. E, se gostar, indique: quem traz uma venda ganha parte dela.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="#vitrine" external sameTab size="lg" className="bg-broo-crista text-white hover:bg-broo-crista-2 focus-visible:ring-broo-crista focus-visible:ring-offset-broo-ink">
              Ver a vitrine
            </ButtonLink>
            <ButtonLink
              href="/afiliados"
              size="lg"
              variant="ghost"
              className="border border-white/25 text-white hover:bg-white/10 hover:text-white focus-visible:ring-white focus-visible:ring-offset-broo-ink"
            >
              Ganhe até 30% indicando
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </ButtonLink>
          </div>
          <Link
            href="/como-funciona"
            className="mt-4 inline-flex items-center gap-2 rounded-lg py-1 text-sm font-semibold text-broo-creme hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-broo-ink"
          >
            <PlayCircle aria-hidden="true" className="h-5 w-5 text-broo-crista-2" />
            Como funciona: veja em vídeo
          </Link>
          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-broo-creme/80">
            {PONTOS.map((p) => (
              <li key={p} className="flex items-center gap-1.5">
                <BadgeCheck aria-hidden="true" className="h-4 w-4 shrink-0 text-broo-crista-2" />
                {p}
              </li>
            ))}
          </ul>
        </div>

        {capas.length > 0 && (
          <div className="relative mx-auto flex h-[19rem] w-full max-w-md items-start justify-center sm:h-[22rem]">
            {capas.map((p, i) => (
              <CapaComPreco
                key={p.id}
                product={p}
                className={cn(
                  'absolute',
                  capas.length === 1 && 'left-1/2 top-2 -translate-x-1/2 rotate-2',
                  capas.length > 1 && i === 0 && 'left-0 top-10 -rotate-6',
                  capas.length > 1 && i === 1 && 'left-1/2 top-0 z-10 -translate-x-1/2 rotate-2 scale-105',
                  i === 2 && 'right-0 top-14 rotate-6',
                  capas.length === 2 && i === 1 && 'left-auto right-0 translate-x-0',
                )}
              />
            ))}
          </div>
        )}
      </Container>
    </section>
  );
}
