import { ArrowRight } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';

const NUMEROS = [
  { valor: 'até 30%', texto: 'por venda; cada produto mostra quanto paga' },
  { valor: '20%', texto: 'por venda nos pacotes do Vire Jogo' },
  { valor: 'Pix', texto: 'toda semana, a partir de R$ 50' },
];

/** Terceira porta da loja: indicar e ganhar (programa de afiliados, /afiliados). */
export function AfiliadosFaixa() {
  return (
    <section aria-labelledby="afiliados-titulo" className="mt-16 bg-broo-ink py-14 text-white sm:py-16">
      <Container>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-broo-crista-2">Programa de afiliados</p>
            <h2 id="afiliados-titulo" className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Indicou, vendeu, ganhou.
            </h2>
            <p className="mt-3 max-w-md text-broo-creme/75">
              Crie sua conta, pegue o seu link e mande para quem pode gostar. A comissão é calculada sozinha a cada compra paga.
            </p>
            <ButtonLink
              href="/afiliados"
              size="lg"
              className="mt-7 bg-broo-crista text-white hover:bg-broo-crista-2 focus-visible:ring-broo-crista focus-visible:ring-offset-broo-ink"
            >
              Quero ser afiliado
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </ButtonLink>
          </div>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {NUMEROS.map(({ valor, texto }) => (
              <li key={valor} className="rounded-2xl bg-white/[0.06] p-5 ring-1 ring-inset ring-white/10">
                <p className="text-4xl font-extrabold tracking-tight text-broo-crista-2">{valor}</p>
                <p className="mt-2 text-sm leading-6 text-broo-creme/75">{texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
