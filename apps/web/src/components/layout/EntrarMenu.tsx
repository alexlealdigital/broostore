import { ChevronDown, Handshake, PenLine, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'wouter';
import { AUTHOR_PANEL_URL } from '@/lib/config';
import { cn } from '@/lib/cn';

const item =
  'flex items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-surface-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500';

/** Botão "Entrar" do cabeçalho: leva à área do autor (painel na API) ou à do afiliado (/afiliados). */
export function EntrarMenu({ className }: { className?: string }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent | TouchEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAberto(false);
        botao.current?.focus();
      }
    };
    document.addEventListener('mousedown', fora);
    document.addEventListener('touchstart', fora);
    window.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', fora);
      document.removeEventListener('touchstart', fora);
      window.removeEventListener('keydown', esc);
    };
  }, [aberto]);

  return (
    <div ref={caixa} className={cn('relative', className)}>
      <button
        ref={botao}
        type="button"
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls="menu-entrar"
        onClick={() => setAberto((v) => !v)}
        className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-surface-line px-3 text-sm font-semibold text-ink transition hover:bg-surface-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <UserRound aria-hidden="true" className="h-4 w-4" />
        Entrar
        <ChevronDown aria-hidden="true" className={cn('h-4 w-4 transition-transform', aberto && 'rotate-180')} />
      </button>

      {aberto && (
        <div
          id="menu-entrar"
          role="menu"
          className="animate-fade-in absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border border-surface-line bg-white p-1.5 shadow-card"
        >
          <a role="menuitem" href={AUTHOR_PANEL_URL} className={item} onClick={() => setAberto(false)}>
            <PenLine aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
            <span>
              <span className="block text-sm font-semibold text-ink">Área do autor</span>
              <span className="block text-xs text-ink-muted">Publique e venda seus produtos, defina a comissão de afiliados</span>
            </span>
          </a>
          <Link role="menuitem" href="/afiliados" className={item} onClick={() => setAberto(false)}>
            <Handshake aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              <span className="block text-sm font-semibold text-ink">Área do afiliado</span>
              <span className="block text-xs text-ink-muted">Seu link, suas vendas e seus saques</span>
            </span>
          </Link>
        </div>
      )}
    </div>
  );
}
