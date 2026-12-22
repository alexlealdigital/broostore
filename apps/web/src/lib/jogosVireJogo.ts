/**
 * Jogos do Vire Jogo mostrados na vitrine da BrooStore. Nao sao produtos do banco: o jogo
 * e montado e pago no proprio Vire Jogo (o lojista testa a demo, poe a marca e paga ali, no
 * checkout da BrooStore em modal). Por isso o card leva para o virejogo.com.br.
 * Preco: o mesmo do Vire Jogo (src/catalogo/lancamento.ts de la): R$ 129,90, com o
 * "Preco de Natal" de R$ 97 ate 31/12/2026 23:59 de Brasilia.
 */
export interface JogoVireJogo {
  id: string;
  titulo: string;
  /** linha curta no card: para quem e */
  publico: string;
  descricao: string;
  capa: string;
  href: string;
  precoCheio: number;
  precoEspecial: number | null;
  nomeEspecial: string;
  /** ate quando vale o preco especial (fim incluido) */
  fimEspecial: Date | null;
}

export const JOGOS_VIREJOGO: JogoVireJogo[] = [
  {
    id: 'quiz',
    titulo: 'Show de Perguntas',
    publico: 'Jogo com a marca da sua empresa',
    descricao: 'Quiz com a marca da sua empresa: 3 vidas, ajudas e cupom para quem joga.',
    capa: '/capas/show-de-perguntas.webp',
    href: 'https://virejogo.com.br/?jogo=quiz',
    precoCheio: 129.9,
    precoEspecial: 97,
    nomeEspecial: 'Preço de Natal',
    fimEspecial: new Date('2026-12-31T23:59:59-03:00'),
  },
];

/** Preco que vale agora: o especial ate o fim dele, depois o cheio. */
export function precoAgora(jogo: JogoVireJogo, agora: Date = new Date()): { preco: number; de: number | null; especial: boolean } {
  const especial = jogo.precoEspecial !== null && jogo.fimEspecial !== null && agora.getTime() <= jogo.fimEspecial.getTime();
  return especial ? { preco: jogo.precoEspecial!, de: jogo.precoCheio, especial } : { preco: jogo.precoCheio, de: null, especial };
}
