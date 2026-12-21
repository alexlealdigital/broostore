// Edge Function de /como-funciona (Netlify, Deno).
//
// O link de um vídeo (/como-funciona?v=vender) chega no WhatsApp com o título, a duração
// e a imagem daquele vídeo, em vez do cartão geral da loja. Só os robôs que montam o
// cartão recebem a página trocada; para as pessoas ela sai como sempre (a página escolhe o
// vídeo pelo ?v=). Se algo falhar, devolve a página sem mexer.
import { FORMATO_SLUG_VIDEO, ROBO_DE_CARTAO, VIDEOS_BASE, aplicarCartaoVideo } from '../../src/lib/videos-base.ts';

interface Contexto {
  next: () => Promise<Response>;
}

export default async (request: Request, context: Contexto): Promise<Response> => {
  const resposta = await context.next();
  try {
    if (!ROBO_DE_CARTAO.test(request.headers.get('user-agent') || '')) return resposta;
    if (!(resposta.headers.get('content-type') || '').includes('text/html')) return resposta;
    const url = new URL(request.url);
    const slug = (url.searchParams.get('v') || '').toLowerCase();
    if (!FORMATO_SLUG_VIDEO.test(slug)) return resposta;
    const video = VIDEOS_BASE.find((v) => v.slug === slug);
    if (!video) return resposta;
    const html = aplicarCartaoVideo(await resposta.text(), video, url.origin);
    const cabecalhos = new Headers(resposta.headers);
    cabecalhos.delete('content-length');
    cabecalhos.delete('etag');
    cabecalhos.set('cache-control', 'public, max-age=0, must-revalidate');
    return new Response(html, { status: resposta.status, headers: cabecalhos });
  } catch {
    return resposta;
  }
};

export const config = { path: '/como-funciona' };
