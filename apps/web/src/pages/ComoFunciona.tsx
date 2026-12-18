import { ArrowRight, Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PageShell } from '@/components/layout/PageShell';
import { ButtonLink } from '@/components/ui/Button';
import { usePageMeta } from '@/hooks/usePageMeta';
import { cn } from '@/lib/cn';
import { VIDEOS, videoDoEndereco, type VideoPassoAPasso } from '@/lib/videos';

/**
 * "Como funciona": o passo a passo em vídeo. Botões de tema em cima e um só player;
 * tocar num tema troca o vídeo no mesmo lugar e já começa a tocar. O tema vai para o
 * endereço (#vender), então dá para mandar o link direto de um vídeo. O vídeo só
 * carrega quando a pessoa toca no play.
 */
export default function ComoFunciona() {
  usePageMeta('Como funciona', 'Veja em vídeo, tela por tela, como vender e como ganhar indicando na BrooStore.');
  const [atual, setAtual] = useState<VideoPassoAPasso>(() => videoDoEndereco(window.location.hash));
  const tocarAoTrocar = useRef(false);
  const video = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const aoMudar = () => setAtual(videoDoEndereco(window.location.hash));
    window.addEventListener('hashchange', aoMudar);
    return () => window.removeEventListener('hashchange', aoMudar);
  }, []);

  useEffect(() => {
    if (!tocarAoTrocar.current) return;
    tocarAoTrocar.current = false;
    video.current?.play().catch(() => {});
  }, [atual]);

  function escolher(v: VideoPassoAPasso) {
    if (v.slug === atual.slug) return;
    tocarAoTrocar.current = true;
    history.replaceState(null, '', `#${v.slug}`);
    setAtual(v);
  }

  const id = `video-${atual.slug}`;
  return (
    <PageShell title="Veja como funciona, tela por tela." intro="Vídeos curtos, gravados no celular, com legenda. Dá para assistir sem som.">
      <div role="group" aria-label="Escolha o tema" className="mb-7 flex flex-wrap gap-2.5">
        {VIDEOS.map((v) => {
          const ativo = v.slug === atual.slug;
          return (
            <button
              key={v.slug}
              type="button"
              aria-pressed={ativo}
              aria-controls="player"
              onClick={() => escolher(v)}
              className={cn(
                'min-h-11 rounded-full border-2 px-5 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
                ativo ? 'border-broo-ink bg-broo-ink text-white' : 'border-surface-line bg-white text-ink hover:border-broo-ink',
              )}
            >
              {v.rotulo}
            </button>
          );
        })}
      </div>

      <article id="player" aria-labelledby={id} aria-live="polite" className="grid items-start gap-6 md:grid-cols-[340px_1fr] md:items-center md:gap-12">
        <div className="w-full max-w-[340px] justify-self-center overflow-hidden rounded-[28px] border-[6px] border-broo-ink bg-broo-ink shadow-card-hover md:justify-self-start">
          <video
            key={atual.slug}
            ref={video}
            controls
            playsInline
            preload="none"
            poster={`/videos/${atual.slug}.webp`}
            width={720}
            height={1280}
            aria-describedby={`${id}-desc`}
            className="block aspect-[9/16] h-auto w-full bg-broo-ink"
          >
            <source src={`/videos/${atual.slug}.mp4`} type="video/mp4" />
            Seu navegador não toca este vídeo. <a href={`/videos/${atual.slug}.mp4`}>Baixe o vídeo</a>.
          </video>
        </div>
        <div className="grid justify-items-start gap-3">
          <h2 id={id} className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {atual.titulo}
          </h2>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-ink-muted">
            <Clock aria-hidden="true" className="h-4 w-4" /> {atual.duracao}
          </p>
          <p id={`${id}-desc`} className="max-w-[46ch] text-[15px] leading-7 text-ink-soft">
            {atual.descricao}
          </p>
          <ButtonLink
            href={atual.acao.href}
            external={atual.acao.externo}
            sameTab
            size="lg"
            className="mt-2 bg-broo-crista text-white hover:bg-broo-crista-2 focus-visible:ring-broo-crista"
          >
            {atual.acao.texto}
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </ButtonLink>
        </div>
      </article>
    </PageShell>
  );
}
