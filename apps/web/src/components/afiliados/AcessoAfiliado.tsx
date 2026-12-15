import { useRef, useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { CampoSenha } from '@/components/ui/CampoSenha';
import { InputField } from '@/components/ui/Field';
import { cn } from '@/lib/cn';
import { getSupabaseAuth } from '@/lib/supabaseAuth';
import { isEmail } from '@/lib/validators';

type Modo = 'entrar' | 'criar';

function traduzirErroAuth(err: { message?: string; status?: number } | null): string {
  const msg = (err?.message ?? '').toLowerCase();
  if (err?.status === 429 || msg.includes('rate limit') || msg.includes('too many')) return 'Muitas tentativas. Espere alguns minutos.';
  if (msg.includes('invalid login credentials')) return 'E-mail ou senha incorretos.';
  if (msg.includes('email not confirmed')) return 'Confirme seu e-mail pelo link que enviamos e tente de novo.';
  if (msg.includes('already registered') || msg.includes('already been registered')) return 'Esse e-mail já tem conta. Entre com sua senha.';
  if (msg.includes('password should be') || msg.includes('weak')) return 'Use uma senha com pelo menos 8 caracteres.';
  if (msg.includes('fetch') || msg.includes('network')) return 'Sem conexão. Tente de novo.';
  return 'Não foi possível entrar agora. Tente de novo.';
}

/** Entrar / criar conta do afiliado (e-mail + senha; link só no "Esqueci minha senha"). */
export function AcessoAfiliado() {
  const [modo, setModo] = useState<Modo>('criar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erroEmail, setErroEmail] = useState<string | null>(null);
  const [erroSenha, setErroSenha] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setErro(null);
    setAviso(null);
    const em = email.trim();
    const eErr = isEmail(em) ? null : 'Informe um e-mail válido.';
    const sErr = senha.length >= 8 ? null : 'A senha precisa ter pelo menos 8 caracteres.';
    setErroEmail(eErr);
    setErroSenha(sErr);
    if (eErr || sErr) return;

    setEnviando(true);
    const sb = getSupabaseAuth();
    try {
      if (modo === 'entrar') {
        const { error } = await sb.auth.signInWithPassword({ email: em, password: senha });
        if (error) setErro(traduzirErroAuth(error));
      } else {
        const { data, error } = await sb.auth.signUp({
          email: em,
          password: senha,
          options: { emailRedirectTo: `${window.location.origin}/afiliados` },
        });
        if (error) {
          setErro(traduzirErroAuth(error));
        } else if (!data.session) {
          // projeto com confirmação de e-mail ligada (ou e-mail já cadastrado: o Supabase não revela)
          setAviso('Enviamos um link de confirmação para o seu e-mail. Confirme e volte aqui para entrar.');
          setModo('entrar');
          setSenha('');
        }
      }
    } catch {
      setErro('Sem conexão. Tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  async function esqueci() {
    setErro(null);
    setAviso(null);
    const em = email.trim();
    if (!isEmail(em)) {
      setErroEmail('Digite seu e-mail para receber o link.');
      emailRef.current?.focus();
      return;
    }
    setErroEmail(null);
    try {
      await getSupabaseAuth().auth.resetPasswordForEmail(em, { redirectTo: `${window.location.origin}/afiliados/nova-senha` });
    } catch {
      /* resposta neutra de qualquer jeito */
    }
    setAviso('Se o e-mail estiver cadastrado, chega um link em instantes.');
  }

  const aba = (m: Modo, texto: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={modo === m}
      onClick={() => {
        setModo(m);
        setErro(null);
        setAviso(null);
      }}
      className={cn(
        'h-11 flex-1 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
        modo === m ? 'bg-white text-brand-700 shadow-sm' : 'text-ink-muted hover:text-ink',
      )}
    >
      {texto}
    </button>
  );

  return (
    <section aria-labelledby="acesso-titulo" className="rounded-2xl border border-surface-line bg-white p-5 shadow-card sm:p-6">
      <h2 id="acesso-titulo" className="text-lg font-bold text-ink">
        {modo === 'criar' ? 'Crie sua conta de afiliado' : 'Entre na sua área de afiliado'}
      </h2>
      <p className="mt-1 text-sm text-ink-muted">Já é autor da BrooStore? Use o mesmo e-mail e senha.</p>

      <div role="tablist" aria-label="Acesso" className="mt-4 flex gap-1 rounded-xl bg-surface-alt p-1">
        {aba('criar', 'Criar conta')}
        {aba('entrar', 'Entrar')}
      </div>

      <form onSubmit={enviar} noValidate className="mt-5 space-y-4">
        <InputField
          ref={emailRef}
          label="E-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={erroEmail}
        />
        <CampoSenha
          label={modo === 'criar' ? 'Crie uma senha' : 'Senha'}
          autoComplete={modo === 'criar' ? 'new-password' : 'current-password'}
          hint={modo === 'criar' ? 'Mínimo de 8 caracteres.' : undefined}
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          error={erroSenha}
        />

        {erro && <Alert tone="error">{erro}</Alert>}
        {aviso && <Alert tone="success">{aviso}</Alert>}

        <Button type="submit" size="lg" className="w-full" loading={enviando}>
          {enviando ? (modo === 'criar' ? 'Criando…' : 'Entrando…') : modo === 'criar' ? 'Criar conta' : 'Entrar'}
        </Button>

        {modo === 'entrar' && (
          <button
            type="button"
            onClick={esqueci}
            className="w-full rounded text-center text-sm font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            Esqueci minha senha
          </button>
        )}
      </form>
    </section>
  );
}
