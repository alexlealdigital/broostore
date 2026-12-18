import { AlertTriangle, LifeBuoy, PackageOpen } from 'lucide-react';
import { Link } from 'wouter';
import { avisosPlataforma, ehAppDeCriador, passosRecebimento, ROTULO_PLATAFORMA, type Plataforma } from '@/lib/entrega';
import type { Product } from '@/types';

/** Selos de plataforma (Navegador, Android, Windows...). Não aparece para livros. */
export function PlataformasBadges({ plataformas, className = '' }: { plataformas: string[]; className?: string }) {
  if (!plataformas.length) return null;
  return (
    <ul aria-label="Plataformas" className={`flex flex-wrap gap-1 ${className}`}>
      {plataformas.map((p) => (
        <li key={p} className="rounded-full border border-surface-line bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
          {ROTULO_PLATAFORMA[p as Plataforma] ?? p}
        </li>
      ))}
    </ul>
  );
}

/** Página do produto (apps e jogos): como chega, onde funciona e quem dá suporte. */
export function ComoVoceRecebe({ product }: { product: Product }) {
  if (!ehAppDeCriador(product.entrega)) return null;
  const passos = passosRecebimento(product.entrega);
  const avisos = avisosPlataforma(product.plataformas, product.entrega);
  return (
    <section aria-labelledby="como-recebe" className="mt-4 rounded-xl border border-surface-line bg-white px-4 py-4 shadow-card">
      <h2 id="como-recebe" className="flex items-center gap-2 text-sm font-bold text-ink">
        <PackageOpen aria-hidden="true" className="h-4 w-4 text-brand-700" />
        Como você recebe
      </h2>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-6 text-ink-soft">
        {passos.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ol>

      {product.plataformas.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Funciona em</p>
          <PlataformasBadges plataformas={product.plataformas} className="mt-1.5" />
        </div>
      )}

      {product.requisitos && (
        <p className="mt-3 text-sm leading-6 text-ink-soft">
          <span className="font-semibold text-ink">Requisitos:</span> {product.requisitos}
        </p>
      )}
      {product.versao && <p className="mt-1 text-xs text-ink-muted">Versão {product.versao}</p>}

      <ul className="mt-3 space-y-1.5">
        {avisos.map((a) => (
          <li key={a} className="flex items-start gap-2 text-xs leading-5 text-ink-muted">
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
            {a}
          </li>
        ))}
      </ul>

      <p className="mt-3 flex items-start gap-2 border-t border-surface-line pt-3 text-xs leading-5 text-ink-muted">
        <LifeBuoy aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Dúvidas de uso: {product.suporteEmail ? (
            <a className="font-semibold text-brand-700 hover:underline" href={`mailto:${product.suporteEmail}`}>{product.suporteEmail}</a>
          ) : 'o criador'}. Pagamento e reembolso: a BrooStore. Não recebeu?{' '}
          <Link href="/reenviar" className="font-semibold text-brand-700 hover:underline">Reenviar minha compra</Link>.
        </span>
      </p>
    </section>
  );
}
