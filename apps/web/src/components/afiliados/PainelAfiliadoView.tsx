import { Check, Copy, LogOut, MessageCircle, Wallet } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { InputField } from '@/components/ui/Field';
import { linkComRef, mensagemErroAfiliado } from '@/lib/afiliado';
import { afiliadoApi, type ComissaoAfiliado, type PainelAfiliado, type SaqueAfiliado } from '@/lib/afiliadoApi';
import { copyText } from '@/lib/clipboard';
import { cn } from '@/lib/cn';
import { formatBRL } from '@/lib/format';

const dataCurta = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '');

function BotaoCopiar({ texto, rotulo = 'Copiar' }: { texto: string; rotulo?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <Button
      variant="secondary"
      onClick={async () => {
        setOk(await copyText(texto));
        window.setTimeout(() => setOk(false), 2000);
      }}
      aria-live="polite"
    >
      {ok ? <Check aria-hidden="true" className="h-4 w-4 text-emerald-600" /> : <Copy aria-hidden="true" className="h-4 w-4" />}
      {ok ? 'Copiado' : rotulo}
    </Button>
  );
}

function Numero({ titulo, valor, nota, destaque }: { titulo: string; valor: number; nota?: string; destaque?: boolean }) {
  return (
    <div className={cn('rounded-2xl border p-4', destaque ? 'border-emerald-200 bg-emerald-50' : 'border-surface-line bg-white')}>
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{titulo}</p>
      <p className={cn('mt-1 text-xl font-extrabold tabular-nums', destaque ? 'text-emerald-700' : 'text-ink')}>{formatBRL(valor)}</p>
      {nota && <p className="mt-0.5 text-xs text-ink-muted">{nota}</p>}
    </div>
  );
}

const STATUS_COMISSAO: Record<ComissaoAfiliado['status'], { txt: (c: ComissaoAfiliado) => string; cls: string }> = {
  retida: { txt: (c) => `Libera em ${dataCurta(c.libera_em)}`, cls: 'bg-amber-50 text-amber-800' },
  disponivel: { txt: () => 'Disponível', cls: 'bg-emerald-50 text-emerald-700' },
  em_saque: { txt: () => 'Em saque', cls: 'bg-brand-50 text-brand-700' },
  paga: { txt: () => 'Paga', cls: 'bg-surface-alt text-ink-soft' },
  cancelada: { txt: () => 'Reembolsada', cls: 'bg-red-50 text-red-700' },
};

const STATUS_SAQUE: Record<SaqueAfiliado['status'], { txt: string; cls: string }> = {
  pendente: { txt: 'Aguardando Pix', cls: 'bg-amber-50 text-amber-800' },
  pago: { txt: 'Pago', cls: 'bg-emerald-50 text-emerald-700' },
  recusado: { txt: 'Recusado', cls: 'bg-red-50 text-red-700' },
};

export function PainelAfiliadoView({
  painel,
  onAtualizar,
  onSair,
}: {
  painel: PainelAfiliado;
  onAtualizar: (p: PainelAfiliado) => void;
  onSair: () => void;
}) {
  const cad = painel.cadastro!;
  const { resumo, regras } = painel;
  const origem = window.location.origin;
  const linkGeral = `${origem}/?ref=${cad.codigo}`;

  const [colado, setColado] = useState('');
  const linkGerado = colado.trim() ? linkComRef(colado, cad.codigo, origem) : null;

  const [pix, setPix] = useState(cad.pix_chave ?? '');
  const [editandoPix, setEditandoPix] = useState(!cad.pix_chave);
  const [salvandoPix, setSalvandoPix] = useState(false);
  const [pedindo, setPedindo] = useState(false);
  const [verTodos, setVerTodos] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const saquePendente = painel.saques.some((s) => s.status === 'pendente');
  const podeSacar = cad.status === 'ativo' && !!cad.pix_chave && !saquePendente && resumo.disponivel >= regras.saque_minimo;
  const motivoSemSaque = cad.status !== 'ativo'
    ? 'Cadastro bloqueado. Fale com a gente.'
    : saquePendente
      ? 'Você já tem um saque aguardando o Pix.'
      : !cad.pix_chave
        ? 'Cadastre sua chave Pix para pedir o saque.'
        : `Saque a partir de ${formatBRL(regras.saque_minimo)} disponíveis.`;

  const msgWhats = encodeURIComponent(`Olha o que eu encontrei na BrooStore: ${linkGeral}`);

  async function salvarPix(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setAviso(null);
    setSalvandoPix(true);
    try {
      onAtualizar(await afiliadoApi.cadastrar(cad.nome, cad.codigo, pix.trim(), false));
      setEditandoPix(false);
      setAviso('Chave Pix salva.');
    } catch (err) {
      setErro(mensagemErroAfiliado(err));
    } finally {
      setSalvandoPix(false);
    }
  }

  async function pedirSaque() {
    setErro(null);
    setAviso(null);
    setPedindo(true);
    try {
      onAtualizar(await afiliadoApi.pedirSaque());
      setAviso('Saque pedido! O Pix sai na próxima rodada semanal de pagamentos.');
    } catch (err) {
      setErro(mensagemErroAfiliado(err));
    } finally {
      setPedindo(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-ink-muted">Olá, {cad.nome.split(' ')[0]}!</p>
          <p className="text-lg font-bold text-ink">
            Seu código: <span className="rounded-md bg-brand-50 px-2 py-0.5 font-mono text-brand-700">{cad.codigo}</span>
          </p>
        </div>
        <Button variant="ghost" onClick={onSair}>
          <LogOut aria-hidden="true" className="h-4 w-4" /> Sair
        </Button>
      </div>

      {cad.status !== 'ativo' && <Alert tone="warning">Seu cadastro está bloqueado e não gera comissões novas. Fale com a gente pela página de contato.</Alert>}

      <section aria-labelledby="link-titulo" className="rounded-2xl border border-surface-line bg-white p-5 shadow-card">
        <h2 id="link-titulo" className="text-base font-bold text-ink">
          Seu link de divulgação
        </h2>
        <p className="mt-1 break-all rounded-lg bg-surface-alt px-3 py-2 font-mono text-sm text-ink">
          {origem}/?ref=<wbr />
          <span className="inline-block">{cad.codigo}</span>
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <BotaoCopiar texto={linkGeral} rotulo="Copiar link" />
          <a
            href={`https://wa.me/?text=${msgWhats}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
          >
            <MessageCircle aria-hidden="true" className="h-4 w-4" /> Mandar no WhatsApp
          </a>
        </div>

        <div className="mt-5 border-t border-surface-line pt-4">
          <InputField
            label="Link de um produto específico"
            placeholder="Cole aqui o link de um produto da BrooStore"
            value={colado}
            onChange={(e) => setColado(e.target.value)}
            hint="Funciona com qualquer página da loja: o seu código é colocado no fim do link."
            error={colado.trim() && !linkGerado ? 'Esse link não parece válido.' : null}
          />
          {linkGerado && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <p className="min-w-0 flex-1 break-all rounded-lg bg-surface-alt px-3 py-2 font-mono text-xs text-ink">{linkGerado}</p>
              <BotaoCopiar texto={linkGerado} />
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="ganhos-titulo">
        <h2 id="ganhos-titulo" className="mb-3 text-base font-bold text-ink">
          Seus ganhos · {resumo.vendas} {resumo.vendas === 1 ? 'venda' : 'vendas'}
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Numero titulo="Disponível" valor={resumo.disponivel} destaque nota="Pode sacar" />
          <Numero titulo="A liberar" valor={resumo.retido} nota={`Retido ${regras.dias_retencao} dias`} />
          <Numero titulo="Em saque" valor={resumo.em_saque} nota="Aguardando Pix" />
          <Numero titulo="Já recebido" valor={resumo.pago} />
        </div>

        <div className="mt-4 rounded-2xl border border-surface-line bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Wallet aria-hidden="true" className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">Chave Pix</p>
                {!editandoPix && <p className="break-all text-sm text-ink-muted">{cad.pix_chave}</p>}
              </div>
            </div>
            {!editandoPix && (
              <Button variant="ghost" size="sm" onClick={() => setEditandoPix(true)}>
                Trocar
              </Button>
            )}
          </div>
          {editandoPix && (
            <form onSubmit={salvarPix} className="mt-3 flex flex-wrap items-end gap-2">
              <InputField
                label="Sua chave Pix"
                className="min-w-0 flex-1"
                value={pix}
                maxLength={140}
                onChange={(e) => setPix(e.target.value)}
              />
              <Button type="submit" loading={salvandoPix} disabled={!pix.trim()}>
                Salvar
              </Button>
            </form>
          )}

          <div className="mt-4 border-t border-surface-line pt-4">
            <Button size="lg" variant="success" className="w-full" disabled={!podeSacar} loading={pedindo} onClick={pedirSaque}>
              {podeSacar ? `Pedir saque de ${formatBRL(resumo.disponivel)}` : 'Pedir saque'}
            </Button>
            {!podeSacar && <p className="mt-2 text-center text-xs text-ink-muted">{motivoSemSaque}</p>}
          </div>
        </div>

        <div className="mt-3 space-y-2">
          {erro && <Alert tone="error">{erro}</Alert>}
          {aviso && <Alert tone="success">{aviso}</Alert>}
        </div>
      </section>

      {painel.produtos.length > 0 && (
        <section aria-labelledby="indicar-titulo" className="rounded-2xl border border-surface-line bg-white p-5 shadow-card">
          <h2 id="indicar-titulo" className="text-base font-bold text-ink">
            O que indicar
          </h2>
          <p className="mt-1 text-sm text-ink-muted">Quanto você ganha em cada venda feita pelo seu link.</p>
          <ul className="mt-3 divide-y divide-surface-line">
            {(verTodos ? painel.produtos : painel.produtos.slice(0, 6)).map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="line-clamp-2 text-sm font-semibold text-ink">{p.titulo}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {formatBRL(p.preco)} · {p.percentual.toLocaleString('pt-BR')}% ·{' '}
                    <span className="whitespace-nowrap font-bold text-emerald-700">você ganha {formatBRL(p.ganho)}</span>
                  </p>
                </div>
                <div className="shrink-0">
                  <BotaoCopiar texto={`${origem}/produto/${p.id}?ref=${cad.codigo}`} rotulo="Link" />
                </div>
              </li>
            ))}
          </ul>
          {painel.produtos.length > 6 && (
            <Button variant="ghost" className="mt-2 w-full" onClick={() => setVerTodos((v) => !v)}>
              {verTodos ? 'Mostrar menos' : `Ver todos (${painel.produtos.length})`}
            </Button>
          )}
        </section>
      )}

      <section aria-labelledby="vendas-titulo" className="rounded-2xl border border-surface-line bg-white p-5 shadow-card">
        <h2 id="vendas-titulo" className="text-base font-bold text-ink">
          Últimas vendas
        </h2>
        {painel.comissoes.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">Nenhuma venda ainda. Mande seu link para quem pode gostar dos produtos.</p>
        ) : (
          <ul className="mt-3 divide-y divide-surface-line">
            {painel.comissoes.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{c.produto}</p>
                  <p className="text-xs text-ink-muted">
                    {dataCurta(c.criado_em)} · {c.percentual.toLocaleString('pt-BR')}% de {formatBRL(c.valor_base)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className={cn('text-sm font-bold tabular-nums', c.status === 'cancelada' ? 'text-ink-muted line-through' : 'text-ink')}>
                    {formatBRL(c.valor)}
                  </p>
                  <span className={cn('mt-0.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold', STATUS_COMISSAO[c.status].cls)}>
                    {STATUS_COMISSAO[c.status].txt(c)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {painel.saques.length > 0 && (
        <section aria-labelledby="saques-titulo" className="rounded-2xl border border-surface-line bg-white p-5 shadow-card">
          <h2 id="saques-titulo" className="text-base font-bold text-ink">
            Saques
          </h2>
          <ul className="mt-3 divide-y divide-surface-line">
            {painel.saques.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                <p className="text-sm text-ink">
                  {dataCurta(s.criado_em)} · <span className="font-bold tabular-nums">{formatBRL(s.valor)}</span>
                </p>
                <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', STATUS_SAQUE[s.status].cls)}>{STATUS_SAQUE[s.status].txt}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
