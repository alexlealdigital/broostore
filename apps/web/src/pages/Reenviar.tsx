import { CheckCircle2, MailCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { PageShell } from '@/components/layout/PageShell';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { InputField } from '@/components/ui/Field';
import { usePageMeta } from '@/hooks/usePageMeta';
import { pedirReenvio } from '@/lib/reenviar';
import { isEmail } from '@/lib/validators';

/** "Reenviar minha compra": manda de novo os e-mails de entrega (com links novos) para o e-mail da compra. */
export default function Reenviar() {
  usePageMeta('Reenviar minha compra', 'Não achou o e-mail da compra ou o link venceu? Receba tudo de novo no seu e-mail.');
  const [erro, setErro] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'enviando' | 'ok' | 'limite' | 'erro'>('idle');

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get('email') ?? '').trim();
    if (!isEmail(email)) {
      setErro('Informe o e-mail usado na compra.');
      return;
    }
    setErro(null);
    setStatus('enviando');
    setStatus(await pedirReenvio(email));
  };

  return (
    <PageShell title="Reenviar minha compra" intro="Não achou o e-mail ou o link de download venceu? A gente manda tudo de novo, com links novos.">
      <div className="max-w-lg rounded-2xl border border-surface-line bg-white p-5 shadow-card sm:p-7">
        {status === 'ok' ? (
          <div className="py-4 text-center" role="status">
            <CheckCircle2 aria-hidden="true" className="mx-auto h-12 w-12 text-emerald-600" />
            <h2 className="mt-3 text-xl font-bold text-ink">Pedido recebido</h2>
            <p className="mt-1.5 text-sm leading-6 text-ink-muted">
              Se houver compras com esse e-mail, chega um e-mail em instantes. Confira também a caixa de spam e a aba Promoções.
            </p>
            <p className="mt-3 text-xs text-ink-muted">Os links antigos deixam de funcionar: use os do e-mail novo.</p>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="grid gap-4">
            <InputField
              label="E-mail usado na compra"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              error={erro}
              maxLength={160}
            />
            {status === 'limite' && <Alert tone="warning">Muitos pedidos seguidos. Tente de novo daqui a uma hora.</Alert>}
            {status === 'erro' && <Alert tone="error">Sem conexão com a loja agora. Tente de novo em instantes.</Alert>}
            <Button type="submit" variant="accent" size="lg" disabled={status === 'enviando'}>
              <MailCheck aria-hidden="true" className="h-5 w-5" />
              {status === 'enviando' ? 'Enviando…' : 'Reenviar meus e-mails'}
            </Button>
            <p className="text-xs leading-5 text-ink-muted">
              Vale para livros, PDFs, apps e jogos comprados nos últimos 12 meses. Compras reembolsadas não são reenviadas.
            </p>
          </form>
        )}
      </div>
    </PageShell>
  );
}
