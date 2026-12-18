import { describe, expect, it } from 'vitest';
import { avisosPlataforma, normalizarEntrega, normalizarPlataformas, passosRecebimento } from './entrega';

describe('entrega de apps e jogos', () => {
  it('normaliza a forma de entrega (desconhecido vira pdf)', () => {
    expect(normalizarEntrega(' Arquivo ')).toBe('arquivo');
    expect(normalizarEntrega('lote')).toBe('pdf'); // forma de entrega que não existe mais
    expect(normalizarEntrega(null)).toBe('pdf');
    expect(normalizarEntrega('qualquer')).toBe('pdf');
  });

  it('plataformas: só as conhecidas, sem repetir e na ordem oficial', () => {
    expect(normalizarPlataformas(['Windows', 'web', 'ios', 'web'])).toEqual(['web', 'windows']);
    expect(normalizarPlataformas('android')).toEqual([]);
  });

  it('arquivo explica a validade do link pessoal', () => {
    expect(passosRecebimento('arquivo').join(' ')).toContain('30 dias e 5 downloads');
  });

  it('avisos honestos por plataforma', () => {
    const a = avisosPlataforma(['android', 'windows'], 'arquivo').join(' ');
    expect(a).toContain('.apk');
    expect(a).toContain('Executar assim mesmo');
    expect(a).toContain('não instalam');
    expect(avisosPlataforma(['web'], 'chave').join(' ')).toContain('funciona pelo navegador');
    expect(avisosPlataforma(['windows'], 'chave').join(' ')).not.toContain('Executar assim mesmo');
  });
});
