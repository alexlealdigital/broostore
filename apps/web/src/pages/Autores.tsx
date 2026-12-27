import { BookOpen, ExternalLink, Mail, Percent, Upload, Wallet } from 'lucide-react';
import { PageShell } from '@/components/layout/PageShell';
import { ButtonLink } from '@/components/ui/Button';
import { usePageMeta } from '@/hooks/usePageMeta';
import { AUTHOR_PANEL_URL } from '@/lib/config';

const STEPS = [
  { icon: Upload, title: 'Cadastre seu produto', text: 'Envie capa, descrição, preço e o arquivo pelo painel do autor.' },
  { icon: BookOpen, title: 'Apareça na vitrine', text: 'Seu produto entra na BrooStore com página própria, avaliações e busca.' },
  { icon: Mail, title: 'Entrega automática', text: 'Ebooks e licenças vão para o e-mail do cliente assim que o pagamento é confirmado.' },
  { icon: Wallet, title: 'Receba pelas vendas', text: 'Pagamentos via Mercado Pago, com PIX e cartão, direto na plataforma.' },
];

export default function Autores() {
  usePageMeta('Venda na BrooStore', 'Publique ebooks, audiolivros, HQs, games e aplicativos na BrooStore e receba pelas suas vendas.');
  return (
    <PageShell
      title="Publique seu trabalho na BrooStore"
      intro="Você cria, a BrooStore cuida da vitrine, do pagamento seguro e da entrega para o seu cliente."
    >
      <ol className="grid gap-4 sm:grid-cols-2">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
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

      <section aria-labelledby="quanto-recebe" className="mt-8 rounded-2xl border border-surface-line bg-white p-5 shadow-card sm:p-6">
        <h2 id="quanto-recebe" className="text-lg font-bold text-ink">
          Quanto você recebe
        </h2>
        <p className="mt-1 text-sm leading-6 text-ink-muted">A mesma regra vale para todos os produtos da loja:</p>
        <ul className="mt-3 space-y-1.5 text-sm leading-6 text-ink-soft [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1">
          <li>
            A BrooStore fica com <strong>15%</strong> de cada venda, pela vitrine, pagamento seguro e entrega.
          </li>
          <li>
            Se a venda veio de um afiliado, ele ganha o percentual que <strong>você escolher</strong> (de 0 a 30%) sobre o que sobra.
          </li>
          <li>O resto é seu.</li>
        </ul>

        <div className="mt-4">
          <table className="w-full text-[13px] sm:text-sm">
            <caption className="mb-2 text-left text-xs text-ink-muted">Exemplo: produto de R$ 27,90, com 20% para afiliados (calculado sobre R$ 23,71)</caption>
            <thead>
              <tr className="border-b border-surface-line text-left text-xs text-ink-muted">
                <td className="py-2 pr-2"></td>
                <th scope="col" className="py-2 pr-2 text-right font-semibold">Direta</th>
                <th scope="col" className="py-2 text-right font-semibold">Por afiliado</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              <tr className="border-b border-surface-line">
                <th scope="row" className="py-2 pr-2 text-left font-normal text-ink-soft">BrooStore (15%)</th>
                <td className="whitespace-nowrap py-2 pr-2 text-right">R$ 4,19</td>
                <td className="whitespace-nowrap py-2 text-right">R$ 4,19</td>
              </tr>
              <tr className="border-b border-surface-line">
                <th scope="row" className="py-2 pr-2 text-left font-normal text-ink-soft">Afiliado (20%)</th>
                <td className="whitespace-nowrap py-2 pr-2 text-right">—</td>
                <td className="whitespace-nowrap py-2 text-right">R$ 4,74</td>
              </tr>
              <tr>
                <th scope="row" className="py-2 pr-2 text-left font-bold text-ink">Você recebe</th>
                <td className="whitespace-nowrap py-2 pr-2 text-right font-bold text-ink">R$ 23,71</td>
                <td className="whitespace-nowrap py-2 text-right font-bold text-ink">R$ 18,97</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs leading-5 text-ink-muted">
          Você só paga comissão quando a venda vem de um afiliado. O painel do autor faz essa conta para o seu preço na hora de cadastrar.
        </p>
      </section>

      <div className="mt-8 flex items-start gap-3 rounded-2xl border border-brand-100 bg-brand-50/70 p-5 text-sm text-brand-900">
        <Percent aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <p>
          Tem dúvidas sobre condições comerciais, tipos de produto aceitos ou como começar? Escreva pela página de contato e respondemos
          por e-mail.
        </p>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href={AUTHOR_PANEL_URL} external variant="accent" size="lg">
          Acessar o painel do autor
          <ExternalLink aria-hidden="true" className="h-4 w-4" />
          <span className="sr-only">(abre em nova aba)</span>
        </ButtonLink>
        <ButtonLink href="/contato" variant="secondary" size="lg">
          Tirar dúvidas
        </ButtonLink>
      </div>
    </PageShell>
  );
}
