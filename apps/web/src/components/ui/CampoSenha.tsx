import { Eye, EyeOff } from 'lucide-react';
import { forwardRef, useId, useState, type InputHTMLAttributes, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';

export interface CampoSenhaProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'id' | 'className'> {
  label: string;
  error?: string | null;
  hint?: string;
  /** "current-password" no login, "new-password" ao criar/trocar */
  autoComplete: 'current-password' | 'new-password';
  className?: string;
  id?: string;
}

/**
 * Campo de senha padrao dos apps Broo: olho para mostrar/esconder (sem tirar o foco),
 * aviso discreto de Caps Lock e erro perto do campo.
 */
export const CampoSenha = forwardRef<HTMLInputElement, CampoSenhaProps>(function CampoSenha(
  { label, error, hint, autoComplete, className, id, onKeyUp, onBlur, ...rest },
  ref,
) {
  const auto = useId();
  const inputId = id ?? auto;
  const [visivel, setVisivel] = useState(false);
  const [caps, setCaps] = useState(false);
  const descr = error ? `${inputId}-erro` : caps ? `${inputId}-caps` : hint ? `${inputId}-hint` : undefined;

  function checarCaps(e: KeyboardEvent<HTMLInputElement>) {
    setCaps(typeof e.getModifierState === 'function' && e.getModifierState('CapsLock'));
    onKeyUp?.(e);
  }

  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-ink-soft">
        {label}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          type={visivel ? 'text' : 'password'}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={descr}
          onKeyUp={checarCaps}
          onBlur={(e) => {
            setCaps(false);
            onBlur?.(e);
          }}
          className={cn(
            'block h-11 w-full rounded-lg border bg-white pl-3 pr-12 text-sm text-ink shadow-sm transition-colors placeholder:text-gray-400',
            'focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/40',
            error ? 'border-red-400' : 'border-surface-line hover:border-gray-300',
          )}
          {...rest}
        />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setVisivel((v) => !v)}
          aria-label={visivel ? 'Esconder senha' : 'Mostrar senha'}
          aria-pressed={visivel}
          aria-controls={inputId}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          {visivel ? <EyeOff aria-hidden="true" className="h-5 w-5" /> : <Eye aria-hidden="true" className="h-5 w-5" />}
        </button>
      </div>
      {error ? (
        <p id={`${inputId}-erro`} role="alert" className="mt-1.5 text-xs font-medium text-red-600">
          {error}
        </p>
      ) : caps ? (
        <p id={`${inputId}-caps`} className="mt-1.5 text-xs text-amber-700">
          Caps Lock ligado
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1.5 text-xs text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
