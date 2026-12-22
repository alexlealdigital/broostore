import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatBRL } from '@/lib/format';
import { economiaPct, type PlanoAVenda } from '@/lib/planos';

/**
 * Escolha do plano na pagina de um app com varios planos (ex.: BrooStock Mensal ou Anual).
 * Radios de verdade (teclado e leitor de tela), em cartoes grandes para o toque.
 */
export function EscolhaPlano({
  planos,
  escolhido,
  onEscolher,
}: {
  planos: PlanoAVenda[];
  escolhido: number;
  onEscolher: (id: number) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-bold text-ink">Escolha o plano</legend>
      <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
        {planos.map((p) => {
          const ativo = p.def.id === escolhido;
          const economia = economiaPct(p, planos);
          return (
            <label
              key={p.def.id}
              className={cn(
                'relative flex cursor-pointer flex-col rounded-xl border-2 p-4 transition focus-within:ring-2 focus-within:ring-brand-500 focus-within:ring-offset-2',
                ativo ? 'border-brand-600 bg-brand-50/60' : 'border-surface-line bg-white hover:border-brand-200',
              )}
            >
              <input
                type="radio"
                name="plano"
                value={p.def.id}
                checked={ativo}
                onChange={() => onEscolher(p.def.id)}
                className="sr-only"
              />
              <span className="flex items-center justify-between gap-2">
                <span className="text-base font-bold text-ink">{p.def.nome}</span>
                {economia > 0 ? (
                  <span className="rounded-md bg-accent-500 px-1.5 py-0.5 text-[11px] font-extrabold text-ink">-{economia}%</span>
                ) : (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex h-5 w-5 items-center justify-center rounded-full border-2',
                      ativo ? 'border-brand-600 bg-brand-600 text-white' : 'border-surface-line',
                    )}
                  >
                    {ativo && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                )}
              </span>
              <span className="mt-2 flex items-baseline gap-1">
                <span className="text-2xl font-extrabold tracking-tight text-ink">{formatBRL(p.porMes)}</span>
                <span className="text-sm font-semibold text-ink-muted">/mês</span>
              </span>
              {p.def.meses > 1 && (
                <span className="text-xs font-semibold text-ink-soft">
                  {formatBRL(p.product.price)} por {p.def.meses} meses
                </span>
              )}
              <span className="mt-1.5 text-xs leading-5 text-ink-muted">{p.def.detalhe}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
