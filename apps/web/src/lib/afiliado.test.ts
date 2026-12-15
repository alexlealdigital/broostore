import { afterEach, describe, expect, it } from 'vitest';
import { REF_STORAGE_KEY, capturarRef, linkComRef, mensagemErroAfiliado, normalizarCodigo, refAtual, sugerirCodigo } from './afiliado';

afterEach(() => localStorage.clear());

describe('link do afiliado', () => {
  it('captura ?ref= em maiusculas e guarda por 30 dias', () => {
    expect(capturarRef('?ref=ana10&x=1', 1000)).toBe('ANA10');
    expect(refAtual(1000 + 29 * 86_400_000)).toBe('ANA10');
    expect(refAtual(1000 + 31 * 86_400_000)).toBeNull();
  });

  it('o ultimo link clicado vence', () => {
    capturarRef('?ref=ANA10', 1000);
    capturarRef('?ref=BOB20', 2000);
    expect(refAtual(3000)).toBe('BOB20');
  });

  it('ignora codigo invalido e nao apaga o anterior', () => {
    capturarRef('?ref=ANA10', 1000);
    expect(capturarRef('?ref=<script>', 2000)).toBeNull();
    expect(capturarRef('', 2000)).toBeNull();
    expect(refAtual(3000)).toBe('ANA10');
  });

  it('armazenamento corrompido nao quebra o checkout', () => {
    localStorage.setItem(REF_STORAGE_KEY, '{lixo');
    expect(refAtual()).toBeNull();
  });

  it('normaliza e valida', () => {
    expect(normalizarCodigo(' ana10 ')).toBe('ANA10');
    expect(normalizarCodigo('ab')).toBeNull();
    expect(normalizarCodigo('com espaco')).toBeNull();
  });

  it('monta link com ref mantendo outros parametros', () => {
    expect(linkComRef('/produto/12?x=1', 'ANA10', 'https://broostore.netlify.app')).toBe('https://broostore.netlify.app/produto/12?x=1&ref=ANA10');
    expect(linkComRef('https://broostore.netlify.app/?ref=OUTRO', 'ANA10', 'https://broostore.netlify.app')).toBe('https://broostore.netlify.app/?ref=ANA10');
    expect(linkComRef('javascript:alert(1)', 'ANA10', 'https://broostore.netlify.app')).toBeNull();
  });

  it('sugere codigo a partir do nome', () => {
    expect(sugerirCodigo('Ana Sousa Lima')).toBe('ANASOUSALIMA');
    expect(sugerirCodigo('João')).toBe('JOAO');
    expect(sugerirCodigo('Al')).toBe('');
  });

  it('traduz erros do banco', () => {
    expect(mensagemErroAfiliado({ message: 'codigo_em_uso' })).toBe('Esse código já está em uso. Tente outro.');
    expect(mensagemErroAfiliado(new Error('qualquer'))).toMatch(/Tente de novo/);
  });
});
