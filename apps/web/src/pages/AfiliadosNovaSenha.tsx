import { useEffect, useState, type FormEvent } from 'react';
import { useLocation } from 'wouter';
import { PageShell } from '@/components/layout/PageShell';
import { Alert } from '@/components/ui/Alert';
import { Button, ButtonLink } from '@/components/ui/Button';
import { CampoSenha } from '@/components/ui/CampoSenha';
import { usePageMeta } from '@/hooks/usePageMeta';
import { getSupabaseAuth } from '@/lib/supabaseAuth';

/** Destino do link "Esqueci minha senha": cria a senha nova e já entra na área do afiliado. */
export default function AfiliadosNovaSenha() {
  usePageMeta('Nova senha');
  const [, navegar] = useLocation();
  const [pronto, setPronto] = useState<'esperando' | 'ok' | 'expirado'>('esperando');
  const [senha, setSenha] = useState('');
  const [confirma, setConfirma] = useState('');
  const [erro1, setErro1] = useState<string | null>(null);
  const [erro2, setErro2] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    const sb = getSupabaseAuth();
    let vivo = true;
    const hash = window.location.hash;
    if (/error/i.test(hash)) {
      setPronto('expirado');
      return;
    }
    const { data } = sb.auth.onAuthStateChange((evento, s) => {
      if (vivo && s && (evento === 'PASSWORD_RECOVERY' || evento === 'SIGNED_IN' || evento === 'INITIAL_SESSION')) setPronto('ok');
    });
    sb.auth.getSession().then(({ data: d }) => vivo && d.session && setPronto('ok'));
    // o link leva até uns segundos para virar sessão; sem sessão depois disso, venceu
    const t = window.setTimeout(() => {
      sb.auth.getSession().then(({ data: d }) => vivo && !d.session && setPronto('expirado'));
    }, 4000);
    return () => {
      vivo = false;
      window.clearTimeout(t);
      data.subscription.unsubscribe();
    };
  }, []);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (salvando) return;
    setErro(null);
    const e1 = senha.length >= 8 ? null : 'A senha precisa ter pelo menos 8 caracteres.';
    const e2 = confirma === senha ? null : 'As senhas não são iguais.';
    setErro1(e1);
    setErro2(e2);
    if (e1 || e2) return;
    setSalvando(true);
    try {
      const { error } = await getSupabaseAuth().auth.updateUser({ password: senha });
      if (error) {
        setErro(/session|expired|jwt/i.test(error.message) ? 'Esse link expirou. Peça outro.' : 'Não foi possível salvar. Tente de novo.');
      } else {
        navegar('/afiliados', { replace: true });
      }
    } catch {
      setErro('Sem conexão. Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <PageShell title="Crie sua nova senha">
      <div className="max-w-md">
        {pronto === 'expirado' ? (
          <div className="space-y-4">
            <Alert tone="warning">Esse link expirou. Peça outro.</Alert>
            <ButtonLink href="/afiliados">Voltar e pedir outro link</ButtonLink>
          </div>
        ) : (
          <form onSubmit={salvar} noValidate className="space-y-4 rounded-2xl border border-surface-line bg-white p-5 shadow-card">
            <CampoSenha label="Nova senha" autoComplete="new-password" hint="Mínimo de 8 caracteres." value={senha} onChange={(e) => setSenha(e.target.value)} error={erro1} />
            <CampoSenha label="Repita a nova senha" autoComplete="new-password" value={confirma} onChange={(e) => setConfirma(e.target.value)} error={erro2} />
            {erro && <Alert tone="error">{erro}</Alert>}
            <Button type="submit" size="lg" className="w-full" loading={salvando} disabled={pronto !== 'ok'}>
              {salvando ? 'Salvando…' : pronto === 'ok' ? 'Salvar e entrar' : 'Conferindo o link…'}
            </Button>
          </form>
        )}
      </div>
    </PageShell>
  );
}
