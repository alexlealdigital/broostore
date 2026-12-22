import { ArrowUpRight, Gamepad2 } from 'lucide-react';
import { formatBRL } from '@/lib/format';
import { precoAgora, type JogoVireJogo } from '@/lib/jogosVireJogo';

/**
 * Card de um jogo do Vire Jogo na vitrine, no mesmo formato do ProductCard.
 * O card inteiro abre o jogo no virejogo.com.br (demo gratis; montar e pagar e la).
 */
export function JogoVireJogoCard({ jogo }: { jogo: JogoVireJogo }) {
  const { preco, de, especial } = precoAgora(jogo);
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-surface-line bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card-hover focus-within:ring-2 focus-within:ring-brand-500">
      {/* capa de cartucho (15:16) inteira, sem cortar o letreiro, sobre o creme da marca */}
      <div className="relative flex aspect-[4/5] items-center justify-center overflow-hidden bg-broo-creme p-2">
        <img
          src={jogo.capa}
          alt={`Capa do jogo ${jogo.titulo}`}
          loading="lazy"
          decoding="async"
          width={600}
          height={641}
          className="max-h-full w-full rounded-lg object-contain shadow-sm transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        <span className="flex items-center gap-1 truncate text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
          <Gamepad2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          Vire Jogo
        </span>

        <h3 className="line-clamp-2 text-sm font-semibold leading-5 text-ink sm:text-[15px]">
          <a
            href={jogo.href}
            target="_blank"
            rel="noopener"
            className="outline-none after:absolute after:inset-0 after:content-[''] group-hover:text-brand-700"
          >
            {jogo.titulo}
            <span className="sr-only"> (abre o Vire Jogo em nova aba)</span>
          </a>
        </h3>

        <p className="line-clamp-3 text-xs leading-5 text-ink-muted">{jogo.descricao}</p>

        <div className="mt-auto pt-2">
          {especial && (
            <span className="mb-1 inline-block rounded-md bg-accent-500 px-1.5 py-0.5 text-[11px] font-extrabold text-ink">{jogo.nomeEspecial}</span>
          )}
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-lg font-extrabold tracking-tight text-ink">{formatBRL(preco)}</span>
            {de !== null && (
              <span className="text-xs text-ink-muted line-through">
                <span className="sr-only">De </span>
                {formatBRL(de)}
              </span>
            )}
          </p>
          <p className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-brand-700 group-hover:underline">
            Jogar a demo grátis
            <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
          </p>
        </div>
      </div>
    </article>
  );
}
