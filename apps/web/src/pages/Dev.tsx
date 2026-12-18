import { Download, KeyRound } from 'lucide-react';
import { PageShell } from '@/components/layout/PageShell';
import { usePageMeta } from '@/hooks/usePageMeta';

const JS = `<script src="https://broostore.com.br/sdk/broo-licenca.js"></script>
<script>
  const lic = BrooLicenca.criar({ produtoId: 123 }); // o número do seu produto

  // Ao abrir o app: confere a chave salva
  lic.conferirSalva().then(r => r.ok ? liberarApp() : pedirChave());

  // Quando a pessoa digita a chave
  async function ativar(chave) {
    const r = await lic.validar(chave);
    if (r.ok) liberarApp(); else mostrarErro(r.mensagem);
  }
</script>`;

const CS = `// Copie BrooLicenca.cs para Assets/Scripts
void Start() {
    StartCoroutine(BrooLicenca.ConferirSalva(123, r => {
        if (r.ok) Liberar(); else MostrarTelaDeChave();
    }));
}

public void Ativar(string chave) {
    StartCoroutine(BrooLicenca.Validar(123, chave, r => {
        if (r.ok) Liberar(); else Mostrar(r.mensagem);
    }));
}`;

const API = `POST https://mercadopago-final.onrender.com/api/validar_chave
Content-Type: application/json

{ "chave_serial": "BROO-7K2M-X9QP-4HD3-R8WN", "product_id": 123, "device_id": "id-estavel-do-aparelho" }

200 { "status": "valid", "codigo": "ok", "licenca": { "plano": "anual", "vitalicia": false,
      "expira_em": "2027-12-18T00:00:00", "dias_restantes": 365,
      "dispositivos": { "usados": 1, "maximo": 2 } } }`;

const CODIGOS: [string, string][] = [
  ['ok', 'Chave válida: libere o app.'],
  ['nao_encontrada', 'A chave não existe. Peça para conferir o e-mail da compra.'],
  ['produto_diferente', 'A chave é de outro produto.'],
  ['revogada', 'A compra foi reembolsada ou a chave foi cancelada.'],
  ['expirada', 'A validade acabou. O cliente renova comprando de novo.'],
  ['limite_dispositivos', 'A chave já está no máximo de aparelhos. Você libera na Área do autor, aba Chaves.'],
  ['rate_limited', 'Muitas tentativas em 1 minuto. Espere e tente de novo.'],
];

function Codigo({ titulo, codigo }: { titulo: string; codigo: string }) {
  return (
    <figure className="mt-3">
      <figcaption className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{titulo}</figcaption>
      <pre className="mt-1.5 overflow-x-auto rounded-xl bg-broo-ink p-4 text-[13px] leading-6 text-white">
        <code>{codigo}</code>
      </pre>
    </figure>
  );
}

/** Página para criadores: como o app ou jogo confere a chave vendida na BrooStore. */
export default function Dev() {
  usePageMeta('Para desenvolvedores', 'Código pronto para o seu app ou jogo conferir a chave de acesso vendida na BrooStore.');
  return (
    <PageShell
      title="Seu app confere a chave em 5 linhas."
      intro="Vendeu com “Chave de acesso”? A loja gera uma chave por compra e manda por e-mail. Seu app só precisa perguntar à nossa API se a chave vale."
    >
      <div className="grid min-w-0 max-w-3xl gap-10 [&>*]:min-w-0">
        <section aria-labelledby="js">
          <h2 id="js" className="text-xl font-bold text-ink">App web, PWA ou Electron (JavaScript)</h2>
          <p className="mt-1.5 text-sm leading-6 text-ink-soft">
            Sem dependências. Guarda a chave no aparelho e aceita até 3 dias sem internet.
          </p>
          <Codigo titulo="Exemplo" codigo={JS} />
          <a
            href="/sdk/broo-licenca.js"
            download
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-broo-ink px-5 text-sm font-bold text-ink hover:bg-broo-ink hover:text-white"
          >
            <Download aria-hidden="true" className="h-4 w-4" /> Baixar broo-licenca.js
          </a>
        </section>

        <section aria-labelledby="unity">
          <h2 id="unity" className="text-xl font-bold text-ink">Jogo em Unity (C#)</h2>
          <p className="mt-1.5 text-sm leading-6 text-ink-soft">Funciona em Windows, Mac, Linux, Android e WebGL.</p>
          <Codigo titulo="Exemplo" codigo={CS} />
          <a
            href="/sdk/BrooLicenca.cs"
            download
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-broo-ink px-5 text-sm font-bold text-ink hover:bg-broo-ink hover:text-white"
          >
            <Download aria-hidden="true" className="h-4 w-4" /> Baixar BrooLicenca.cs
          </a>
        </section>

        <section aria-labelledby="api">
          <h2 id="api" className="flex items-center gap-2 text-xl font-bold text-ink">
            <KeyRound aria-hidden="true" className="h-5 w-5 text-brand-700" /> A API, para qualquer linguagem
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-ink-soft">
            Chame ao ativar e a cada abertura do app: é assim que a validade e o reembolso passam a valer. Use sempre o mesmo{' '}
            <code>device_id</code> no mesmo aparelho.
          </p>
          <Codigo titulo="Pedido e resposta" codigo={API} />
          <table className="mt-4 w-full text-left text-sm">
            <caption className="sr-only">Códigos de resposta</caption>
            <thead>
              <tr className="border-b border-surface-line text-xs uppercase tracking-wide text-ink-muted">
                <th scope="col" className="py-2 pr-3">codigo</th>
                <th scope="col" className="py-2">O que fazer</th>
              </tr>
            </thead>
            <tbody>
              {CODIGOS.map(([c, t]) => (
                <tr key={c} className="border-b border-surface-line align-top">
                  <td className="py-2 pr-3 font-mono text-[13px] text-ink">{c}</td>
                  <td className="py-2 text-ink-soft">{t}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-xs leading-5 text-ink-muted">
            O e-mail do comprador volta mascarado (ex.: ma***@gmail.com). Nunca coloque a chave de admin nem senhas dentro do app.
          </p>
        </section>
      </div>
    </PageShell>
  );
}
