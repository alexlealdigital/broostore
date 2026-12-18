import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { InputField } from '@/components/ui/Field';
import { mensagemErroAfiliado, normalizarCodigo, sugerirCodigo } from '@/lib/afiliado';
import { afiliadoApi, type PainelAfiliado, type RegrasAfiliado } from '@/lib/afiliadoApi';

/** Regras do programa (mesmo texto na landing e no aceite). */
export function RegrasPrograma({ regras }: { regras: RegrasAfiliado }) {
  const pct = (n: number) => `${n.toLocaleString('pt-BR')}%`;
  const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  return (
    <ul className="space-y-2 text-sm leading-6 text-ink-soft [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1">
      <li>
        Cada produto paga um percentual próprio, de <strong>até {pct(regras.pct_maximo)}</strong>: {pct(regras.pct_padrao)} nos produtos da
        BrooStore, {pct(regras.pct_virejogo)} nos pacotes do Vire Jogo e, nos produtos de criadores parceiros, o percentual que o próprio
        criador escolheu. O seu painel mostra quanto cada produto paga.
      </li>
      <li>
        Nos produtos de criadores parceiros, a comissão é calculada sobre o valor pago menos a taxa da loja ({pct(regras.taxa_loja)}).
      </li>
      <li>A venda conta quando o cliente compra em até 30 dias depois de clicar no seu link (vale o último link clicado).</li>
      <li>
        A comissão fica retida por <strong>{regras.dias_retencao} dias</strong>, o prazo de reembolso. Venda reembolsada não gera comissão.
      </li>
      <li>
        Saque a partir de <strong>{brl(regras.saque_minimo)}</strong>, pago por Pix uma vez por semana na chave cadastrada.
      </li>
      <li>Compra feita por você mesmo (com o seu e-mail) não gera comissão.</li>
      <li>Proibido spam, anúncio com a marca BrooStore no Google e promessas que o produto não cumpre. Quebrar as regras bloqueia o cadastro.</li>
      <li>Seu nome e código podem aparecer no ranking de vendas da loja.</li>
      <li>Os pagamentos podem exigir nota fiscal (MEI) ou recibo de autônomo (RPA), conforme a legislação.</li>
    </ul>
  );
}

export function CadastroAfiliado({ painel, onPronto }: { painel: PainelAfiliado; onPronto: (p: PainelAfiliado) => void }) {
  const [nome, setNome] = useState('');
  const [codigo, setCodigo] = useState('');
  const [codigoMexido, setCodigoMexido] = useState(false);
  const [pix, setPix] = useState('');
  const [aceite, setAceite] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [erroCodigo, setErroCodigo] = useState<string | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setErro(null);
    const cod = normalizarCodigo(codigo);
    setErroCodigo(cod ? null : 'Use de 3 a 20 letras ou números, sem espaços.');
    if (!cod) return;
    if (nome.trim().length < 2) {
      setErro('Informe seu nome.');
      return;
    }
    if (!aceite) {
      setErro('Para participar, aceite as regras do programa.');
      return;
    }
    setEnviando(true);
    try {
      onPronto(await afiliadoApi.cadastrar(nome.trim(), cod, pix.trim(), true));
    } catch (err) {
      const msg = mensagemErroAfiliado(err);
      if (msg.includes('código')) setErroCodigo(msg);
      else setErro(msg);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section aria-labelledby="cad-titulo" className="rounded-2xl border border-surface-line bg-white p-5 shadow-card sm:p-6">
      <h2 id="cad-titulo" className="text-lg font-bold text-ink">
        Falta pouco: escolha seu código
      </h2>
      <p className="mt-1 text-sm text-ink-muted">O código vai no seu link de divulgação e não muda depois.</p>

      <form onSubmit={enviar} noValidate className="mt-5 space-y-4">
        <InputField
          label="Seu nome"
          autoComplete="name"
          value={nome}
          onChange={(e) => {
            setNome(e.target.value);
            if (!codigoMexido) setCodigo(sugerirCodigo(e.target.value));
          }}
          required
        />
        <InputField
          label="Seu código"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={20}
          value={codigo}
          onChange={(e) => {
            setCodigoMexido(true);
            setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
          }}
          hint={codigo ? `Seu link: ${window.location.origin}/?ref=${codigo}` : 'Ex.: ANA10, PROFLEAL'}
          error={erroCodigo}
          required
        />
        <InputField
          label="Chave Pix para receber"
          hint="Pode cadastrar depois, mas ela é necessária para pedir o saque."
          value={pix}
          onChange={(e) => setPix(e.target.value)}
          maxLength={140}
        />

        <div className="rounded-xl border border-surface-line bg-surface p-4">
          <p className="mb-2 text-sm font-semibold text-ink">Regras do programa</p>
          <RegrasPrograma regras={painel.regras} />
          <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-ink">
            <input
              type="checkbox"
              checked={aceite}
              onChange={(e) => setAceite(e.target.checked)}
              className="h-5 w-5 rounded border-surface-line accent-brand-600 text-brand-600 focus:ring-brand-500"
            />
            Li e aceito as regras do programa de afiliados
          </label>
        </div>

        {erro && <Alert tone="error">{erro}</Alert>}

        <Button type="submit" size="lg" className="w-full" loading={enviando}>
          {enviando ? 'Salvando…' : 'Quero ser afiliado'}
        </Button>
      </form>
    </section>
  );
}
