import { Link2, Percent, Share2, Wallet } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AcessoAfiliado } from '@/components/afiliados/AcessoAfiliado';
import { CadastroAfiliado, RegrasPrograma } from '@/components/afiliados/CadastroAfiliado';
import { PainelAfiliadoView } from '@/components/afiliados/PainelAfiliadoView';
import { TabelaComissoes } from '@/components/afiliados/TabelaComissoes';
import { PageShell } from '@/components/layout/PageShell';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/StateViews';
import { usePageMeta } from '@/hooks/usePageMeta';
import { mensagemErroAfiliado } from '@/lib/afiliado';
import { afiliadoApi, type PainelAfiliado, type RegrasAfiliado } from '@/lib/afiliadoApi';
import { getSupabaseAuth } from '@/lib/supabaseAuth';

/** Regras mostradas antes do login (as reais vêm do banco depois de entrar). */
const REGRAS_PADRAO: RegrasAfiliado = { pct_padrao: 30, pct_virejogo: 20, pct_maximo: 30, taxa_loja: 15, dias_retencao: 7, saque_minimo: 50 };

const PASSOS = [
  { icon: Link2, title: 'Pegue seu link', text: 'Crie a conta, escolha seu código e copie o link. Serve para a loja toda ou para um produto.' },
  { icon: Share2, title: 'Divulgue', text: 'Mande no WhatsApp, poste no Instagram, coloque na bio. Quem clicar fica marcado por 30 dias.' },
  { icon: Percent, title: 'Ganhe por venda', text: 'Até 30% por venda. Cada produto mostra quanto paga, e a comissão é calculada sozinha a cada compra paga.' },
  { icon: Wallet, title: 'Receba no Pix', text: 'Depois de 7 dias (prazo de reembolso), peça o saque a partir de R$ 50. Pagamos toda semana.' },
];

type Estado =
  | { fase: 'carregando' }
  | { fase: 'fora' }
  | { fase: 'erro'; msg: string }
  | { fase: 'dentro'; painel: PainelAfiliado };

export default function Afiliados() {
  usePageMeta('Seja afiliado', 'Indique produtos da BrooStore e ganhe até 30% por venda, com saque por Pix.');
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [estado, setEstado] = useState<Estado>({ fase: 'carregando' });

  useEffect(() => {
    const sb = getSupabaseAuth();
    let vivo = true;
    sb.auth.getSession().then(({ data }) => vivo && setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_evento, s) => vivo && setSession(s));
    return () => {
      vivo = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const carregar = useCallback(async () => {
    setEstado({ fase: 'carregando' });
    try {
      setEstado({ fase: 'dentro', painel: await afiliadoApi.painel() });
    } catch (err) {
      setEstado({ fase: 'erro', msg: mensagemErroAfiliado(err) });
    }
  }, []);

  const userId = session?.user?.id ?? null;
  useEffect(() => {
    if (session === undefined) return;
    if (!userId) setEstado({ fase: 'fora' });
    else void carregar();
  }, [session, userId, carregar]);

  async function sair() {
    await getSupabaseAuth().auth.signOut();
    setEstado({ fase: 'fora' });
  }

  const painel = estado.fase === 'dentro' ? estado.painel : null;
  const afiliadoPronto = !!painel?.cadastro;

  return (
    <PageShell
      title={afiliadoPronto ? 'Área do afiliado' : 'Ganhe indicando a BrooStore'}
      intro={
        afiliadoPronto
          ? undefined
          : 'Indique e-books, apps e jogos para quem você conhece e receba uma parte de cada venda, direto no Pix.'
      }
    >
      {!afiliadoPronto && (
        <ol className="mb-8 grid gap-4 sm:grid-cols-2">
          {PASSOS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="flex gap-4 rounded-2xl border border-surface-line bg-white p-5 shadow-card">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-ink">
                  {i + 1}. {title}
                </h2>
                <p className="mt-1 text-sm leading-6 text-ink-muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      )}

      {estado.fase === 'carregando' && (
        <div role="status" aria-label="Carregando" className="space-y-3">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      )}

      {estado.fase === 'erro' && (
        <ErrorState title="Não conseguimos abrir sua área" onRetry={carregar}>
          {estado.msg}
        </ErrorState>
      )}

      {estado.fase === 'fora' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <AcessoAfiliado />
          <section aria-labelledby="regras-titulo" className="rounded-2xl border border-surface-line bg-surface p-5 sm:p-6">
            <h2 id="regras-titulo" className="mb-3 text-lg font-bold text-ink">
              Regras do programa
            </h2>
            <RegrasPrograma regras={REGRAS_PADRAO} />
          </section>
        </div>
      )}

      {!afiliadoPronto && estado.fase !== 'carregando' && <TabelaComissoes />}

      {painel && !painel.cadastro && <CadastroAfiliado painel={painel} onPronto={(p) => setEstado({ fase: 'dentro', painel: p })} />}

      {painel?.cadastro && (
        <PainelAfiliadoView painel={painel} onAtualizar={(p) => setEstado({ fase: 'dentro', painel: p })} onSair={sair} />
      )}
    </PageShell>
  );
}
