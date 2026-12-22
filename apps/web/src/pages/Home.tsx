import { useMemo } from 'react';
import { AfiliadosFaixa } from '@/components/home/AfiliadosFaixa';
import { AuthorCta } from '@/components/home/AuthorCta';
import { HeroBroo } from '@/components/home/HeroBroo';
import { VireJogoDestaque } from '@/components/home/VireJogoDestaque';
import { Vitrine } from '@/components/home/Vitrine';
import { ProductGridSkeleton } from '@/components/product/ProductGrid';
import { TrustStrip } from '@/components/product/TrustStrip';
import { Container } from '@/components/ui/Container';
import { EmptyState, ErrorState } from '@/components/ui/StateViews';
import { useAdultContent } from '@/hooks/useAdultContent';
import { useCatalog } from '@/hooks/useCatalog';
import { usePageMeta } from '@/hooks/usePageMeta';

/**
 * Home (dez/2026): tres portas, nesta ordem: comprar (hero + vitrine curada),
 * o produto da casa (Vire Jogo), indicar (afiliados) e vender (autores).
 * Com catalogo pequeno, a vitrine mostra 1 destaque grande + grade, nunca uma grade vazia.
 */
export default function Home() {
  usePageMeta();
  const { products, ratings, status, reload } = useCatalog();
  const { allowed } = useAdultContent();

  const visiveis = useMemo(() => (allowed ? products : products.filter((p) => p.classificacao !== '18')), [products, allowed]);
  // capas primeiro: produto sem imagem nunca abre a vitrine
  const vitrine = useMemo(() => [...visiveis].sort((a, b) => Number(!!b.imageUrl) - Number(!!a.imageUrl)), [visiveis]);
  // O BrooStock (app da casa) fica na capa do meio, em primeiro plano; as outras capas ao lado.
  const destaquesHero = useMemo(() => {
    const comCapa = vitrine.filter((p) => p.imageUrl);
    const casa = comCapa.find((p) => p.grupo?.chave === 'broostock');
    if (!casa) return comCapa.slice(0, 3);
    const outros = comCapa.filter((p) => p !== casa).slice(0, 2);
    return outros.length === 0 ? [casa] : [outros[0]!, casa, ...outros.slice(1)];
  }, [vitrine]);

  return (
    <>
      <HeroBroo destaques={destaquesHero} />
      <TrustStrip />

      {status === 'loading' && (
        <section className="mt-14" aria-label="Carregando a vitrine">
          <Container>
            <ProductGridSkeleton count={4} />
          </Container>
        </section>
      )}

      {status === 'error' && (
        <section className="mt-14">
          <Container>
            <ErrorState title="Não conseguimos carregar a vitrine" onRetry={reload}>
              Pode ser uma instabilidade momentânea. Tente novamente em instantes.
            </ErrorState>
          </Container>
        </section>
      )}

      {status === 'success' && vitrine.length === 0 && (
        <section className="mt-14">
          <Container>
            <EmptyState title="Novos produtos em breve">Estamos preparando a vitrine. Enquanto isso, conheça o Vire Jogo logo abaixo.</EmptyState>
          </Container>
        </section>
      )}

      {status === 'success' && <Vitrine produtos={vitrine} ratings={ratings} />}

      <VireJogoDestaque />
      <AfiliadosFaixa />
      <AuthorCta />
    </>
  );
}
