import { describe, expect, it } from 'vitest';
import { aplicarCartaoVideo, linkDoVideo, slugDoEndereco, VIDEOS_BASE } from './videos-base';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');

describe('compartilhar vídeo do Como funciona', () => {
  it('link de um vídeo: título, duração e imagem do vídeo no cartão', () => {
    const v = VIDEOS_BASE.find((x) => x.slug === 'vender')!;
    const s = aplicarCartaoVideo(html, v, 'https://broostore.com.br');
    expect(s).toContain('<title>Venda o seu trabalho na BrooStore · passo a passo em vídeo</title>');
    expect(s).toContain('<meta property="og:image" content="https://broostore.com.br/og/videos/vender.jpg" />');
    expect(s).toContain('<meta property="og:url" content="https://broostore.com.br/como-funciona?v=vender" />');
    expect(s).toContain('47 segundos, tela por tela');
    expect(s).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(s).toContain('<link rel="canonical" href="https://broostore.com.br/como-funciona?v=vender" />');
    expect(s.match(/property="og:image"/g)).toHaveLength(1);
    expect(s.match(/name="description"/g)).toHaveLength(1);
  });
  it('lê ?v= e os links antigos com #', () => {
    expect(slugDoEndereco('?v=apps', '')).toBe('apps');
    expect(slugDoEndereco('', '#indicar')).toBe('indicar');
    expect(linkDoVideo('https://broostore.com.br/', 'apps')).toBe('https://broostore.com.br/como-funciona?v=apps');
  });
  it('todo vídeo tem slug válido e duração', () => {
    for (const v of VIDEOS_BASE) {
      expect(v.slug).toMatch(/^[a-z0-9-]+$/);
      expect(v.duracao).toBeTruthy();
    }
  });
});
