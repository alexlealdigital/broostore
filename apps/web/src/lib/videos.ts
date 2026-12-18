/** Vídeos do "Como funciona" (arquivos em public/videos/<slug>.mp4 e <slug>.webp). */
import { AUTHOR_PANEL_URL } from './config';

export interface VideoPassoAPasso {
  slug: string;
  rotulo: string;
  titulo: string;
  duracao: string;
  descricao: string;
  acao: { texto: string; href: string; externo?: boolean };
}

export const VIDEOS: VideoPassoAPasso[] = [
  {
    slug: 'indicar',
    rotulo: 'Ganhar indicando',
    titulo: 'Ganhe até 30% indicando produtos',
    duracao: '47 segundos',
    descricao:
      'Crie a conta de afiliado, escolha seu código e cadastre a chave Pix. Mande o seu link: cada venda feita por ele entra no painel, fica disponível em 7 dias e o saque cai por Pix toda semana.',
    acao: { texto: 'Quero ser afiliado', href: '/afiliados' },
  },
  {
    slug: 'vender',
    rotulo: 'Vender como autor',
    titulo: 'Venda o seu trabalho na BrooStore',
    duracao: '47 segundos',
    descricao:
      'Crie a conta de autor, coloque a capa, o título, o preço e o PDF, e publique: o produto entra na vitrine na hora, com entrega automática por e-mail. A loja fica com 15% de cada venda e o saque é por Pix.',
    acao: { texto: 'Quero vender', href: AUTHOR_PANEL_URL, externo: true },
  },
];

export function videoDoEndereco(hash: string): VideoPassoAPasso {
  const slug = decodeURIComponent(hash.replace(/^#/, ''));
  return VIDEOS.find((v) => v.slug === slug) ?? VIDEOS[0]!;
}
