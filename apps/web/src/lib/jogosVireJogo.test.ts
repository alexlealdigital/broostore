import { describe, expect, it } from 'vitest';
import { JOGOS_VIREJOGO, precoAgora } from './jogosVireJogo';

describe('jogo do Vire Jogo na vitrine', () => {
  const quiz = JOGOS_VIREJOGO.find((j) => j.id === 'quiz')!;
  it('vale o Preço de Natal ate 31/12 23:59 de Brasilia, depois o preco cheio', () => {
    expect(precoAgora(quiz, new Date('2026-12-31T23:59:00-03:00'))).toEqual({ preco: 97, de: 129.9, especial: true });
    expect(precoAgora(quiz, new Date('2027-01-01T00:00:01-03:00'))).toEqual({ preco: 129.9, de: null, especial: false });
  });
  it('o card leva ao jogo no virejogo.com.br', () => {
    expect(quiz.href).toBe('https://virejogo.com.br/?jogo=quiz');
  });
});
