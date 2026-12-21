/** Vídeos do "Como funciona" (arquivos em public/videos/<slug>.mp4 e <slug>.webp; prévia em public/og/videos/<slug>.jpg). */
import { AUTHOR_PANEL_URL } from './config';
import { VIDEOS_BASE, slugDoEndereco, type VideoBase } from './videos-base';

export interface VideoPassoAPasso extends VideoBase {
  acao: { texto: string; href: string; externo?: boolean };
}

const ACOES: Record<string, VideoPassoAPasso['acao']> = {
  indicar: { texto: 'Quero ser afiliado', href: '/afiliados' },
  vender: { texto: 'Quero vender', href: AUTHOR_PANEL_URL, externo: true },
  apps: { texto: 'Quero vender', href: AUTHOR_PANEL_URL, externo: true },
};

export const VIDEOS: VideoPassoAPasso[] = VIDEOS_BASE.map((v) => ({ ...v, acao: ACOES[v.slug] ?? { texto: 'Ver a loja', href: '/' } }));

export function videoDoEndereco(search: string, hash: string): VideoPassoAPasso {
  const slug = slugDoEndereco(search, hash);
  return VIDEOS.find((v) => v.slug === slug) ?? VIDEOS[0]!;
}
