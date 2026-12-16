import { ArrowUpRight, Gamepad2, Store, Heart } from 'lucide-react';
import { Container } from '@/components/ui/Container';

const LINHAS = [
  { icon: Store, titulo: 'Para empresas', texto: 'Um jogo com a sua marca, cupom e link para compartilhar no WhatsApp.' },
  { icon: Heart, titulo: 'Para você', texto: 'Seu pet ou sua moto viram o personagem de um jogo só seu.' },
];

/** Destaque fixo do produto da casa: Vire Jogo (Lizards Games). */
export function VireJogoDestaque() {
  return (
    <section aria-labelledby="vire-jogo-titulo" className="mt-14">
      <Container>
        <div className="relative overflow-hidden rounded-3xl bg-broo-creme ring-1 ring-black/5">
          <div aria-hidden="true" className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-broo-crista/15 blur-3xl" />
          <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-[1.2fr_1fr] lg:items-center">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-broo-ink px-3 py-1 text-xs font-bold text-broo-creme">
                <Gamepad2 aria-hidden="true" className="h-3.5 w-3.5" />
                Feito pela Lizards Games
              </p>
              <h2 id="vire-jogo-titulo" className="mt-4 text-2xl font-extrabold tracking-tight text-broo-ink sm:text-4xl">
                Vire Jogo: jogar é grátis.
                <span className="block text-broo-crista">Ter o seu é que é baratinho.</span>
              </h2>
              <p className="mt-3 max-w-lg text-broo-ink/70">
                Minijogos de celular personalizados, prontos para compartilhar. Teste as demos de graça antes de comprar.
              </p>
              <a
                href="https://virejogo.com.br"
                target="_blank"
                rel="noopener"
                className="mt-6 inline-flex h-12 items-center gap-2 rounded-lg bg-broo-ink px-6 text-base font-semibold text-white transition hover:bg-broo-ink-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-broo-crista focus-visible:ring-offset-2"
              >
                Jogar as demos
                <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                <span className="sr-only">(abre em nova aba)</span>
              </a>
            </div>
            <ul className="grid gap-3">
              {LINHAS.map(({ icon: Icon, titulo, texto }) => (
                <li key={titulo} className="flex gap-4 rounded-2xl bg-white p-4 shadow-card">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-broo-crista/10 text-broo-crista">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-bold text-broo-ink">{titulo}</p>
                    <p className="mt-0.5 text-sm leading-6 text-broo-ink/70">{texto}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  );
}
