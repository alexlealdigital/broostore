/**
 * Dados dos vídeos do "Como funciona" e o cartão de cada um no WhatsApp.
 * Este arquivo não importa nada: a Edge Function (netlify/edge-functions/como-funciona.ts)
 * usa as mesmas funções. Vídeo novo = uma linha em VIDEOS_BASE + a ação em videos.ts.
 */
export interface VideoBase {
  slug: string;
  rotulo: string;
  titulo: string;
  duracao: string;
  descricao: string;
}

export const VIDEOS_BASE: VideoBase[] = [
  {
    slug: 'indicar',
    rotulo: 'Ganhar indicando',
    titulo: 'Ganhe até 30% indicando produtos',
    duracao: '47 segundos',
    descricao:
      'Crie a conta de afiliado, escolha seu código e cadastre a chave Pix. Mande o seu link: cada venda feita por ele entra no painel, fica disponível em 7 dias e o saque cai por Pix toda semana.',
  },
  {
    slug: 'vender',
    rotulo: 'Vender como autor',
    titulo: 'Venda o seu trabalho na BrooStore',
    duracao: '47 segundos',
    descricao:
      'Crie a conta de autor, coloque a capa, o título, o preço e o PDF, e publique: o produto entra na vitrine na hora, com entrega automática por e-mail. A loja fica com 15% de cada venda e o saque é por Pix.',
  },
  {
    slug: 'apps',
    rotulo: 'Vender app ou jogo',
    titulo: 'Venda o seu app ou jogo',
    duracao: '69 segundos',
    descricao:
      'Escolha App ou Jogo, coloque capa, preço e plataformas e diga como o comprador recebe: arquivo com link só dele ou chave que o seu app confere. Depois da revisão (até 2 dias úteis), entra na vitrine. A loja fica com 15% e o saque é por Pix.',
  },
];

export const CAMINHO_VIDEOS = '/como-funciona';

/** Robôs que montam o cartão de um link (WhatsApp, Instagram, Facebook, Telegram...). */
export const ROBO_DE_CARTAO =
  /whatsapp|facebookexternalhit|facebot|meta-externalagent|instagram|twitterbot|telegrambot|slackbot|linkedinbot|discordbot|skypeuripreview|pinterest|googlebot|bingbot|applebot|embedly|vkshare|redditbot|iframely/i;

export const FORMATO_SLUG_VIDEO = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;

export function escaparHtml(v: string): string {
  return v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}

/** Slug pedido no endereço: ?v=slug (novo) ou #slug (links antigos). */
export function slugDoEndereco(search: string, hash: string): string {
  const v = new URLSearchParams(search).get('v');
  return decodeURIComponent((v || hash.replace(/^#/, '')).toLowerCase());
}

export function linkDoVideo(origem: string, slug: string): string {
  return `${origem.replace(/\/$/, '')}${CAMINHO_VIDEOS}?v=${encodeURIComponent(slug)}`;
}

export function textoParaCompartilhar(v: VideoBase, url: string): string {
  return `${v.titulo}: veja em ${v.duracao}, tela por tela. ${url}`;
}

/** Troca título, descrição, Open Graph e canonical da página pelos do vídeo. */
export function aplicarCartaoVideo(html: string, v: VideoBase, origem: string): string {
  const url = escaparHtml(linkDoVideo(origem, v.slug));
  const titulo = escaparHtml(`${v.titulo} · passo a passo em vídeo`);
  const descricao = escaparHtml(`${v.duracao}, tela por tela, com legenda. ${v.descricao}`);
  const imagem = escaparHtml(`${origem.replace(/\/$/, '')}/og/videos/${v.slug}.jpg`);
  const meta = (s: string, attr: 'name' | 'property', chave: string, valor: string) => {
    const re = new RegExp(`<meta\\s+${attr}="${chave}"\\s+content="[^"]*"\\s*/?>`);
    const tag = `<meta ${attr}="${chave}" content="${valor}" />`;
    return re.test(s) ? s.replace(re, tag) : s.replace('</head>', `  ${tag}\n  </head>`);
  };
  let s = html.replace(/<title>[^<]*<\/title>/, `<title>${titulo}</title>`);
  s = s.replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/s, `<meta name="description" content="${descricao}" />`);
  s = s.replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/s, `<meta property="og:description" content="${descricao}" />`);
  s = meta(s, 'property', 'og:title', titulo);
  s = meta(s, 'property', 'og:url', url);
  s = meta(s, 'property', 'og:image', imagem);
  s = meta(s, 'property', 'og:image:width', '1200');
  s = meta(s, 'property', 'og:image:height', '630');
  s = meta(s, 'name', 'twitter:card', 'summary_large_image');
  s = meta(s, 'name', 'twitter:title', titulo);
  s = meta(s, 'name', 'twitter:description', descricao);
  s = meta(s, 'name', 'twitter:image', imagem);
  s = s.replace(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${url}" />`);
  return s;
}
