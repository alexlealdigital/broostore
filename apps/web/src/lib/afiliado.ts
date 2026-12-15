/**
 * Programa de afiliados (frontend).
 *
 * Link do afiliado: qualquer pagina da loja com ?ref=CODIGO (ex.: /produto/12?ref=ANA10).
 * O codigo vale 30 dias neste navegador e o ultimo link clicado vence.
 * No checkout ele segue como `vendedor_codigo`; a API ignora codigo inexistente
 * sem bloquear a compra, e a comissao e calculada no banco (gatilho em cobrancas).
 */

export const REF_STORAGE_KEY = 'broo_ref';
export const REF_DIAS = 30;
const CODIGO_RE = /^[A-Z0-9]{3,20}$/;

export function normalizarCodigo(raw: string | null | undefined): string | null {
  const c = (raw ?? '').trim().toUpperCase();
  return CODIGO_RE.test(c) ? c : null;
}

/** Le ?ref= (ou ?afiliado=) da query string e guarda por 30 dias. Retorna o codigo guardado, se houver. */
export function capturarRef(search: string, agora: number = Date.now()): string | null {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const codigo = normalizarCodigo(params.get('ref') ?? params.get('afiliado'));
  if (!codigo) return null;
  try {
    localStorage.setItem(REF_STORAGE_KEY, JSON.stringify({ codigo, ate: agora + REF_DIAS * 86_400_000 }));
  } catch {
    /* navegador sem armazenamento: o link ainda vale nesta pagina */
  }
  return codigo;
}

/** Codigo de afiliado ainda valido neste navegador (ou null). */
export function refAtual(agora: number = Date.now()): string | null {
  try {
    const salvo = JSON.parse(localStorage.getItem(REF_STORAGE_KEY) ?? 'null') as { codigo?: string; ate?: number } | null;
    if (!salvo || typeof salvo.ate !== 'number' || salvo.ate <= agora) return null;
    return normalizarCodigo(salvo.codigo);
  } catch {
    return null;
  }
}

/** Acrescenta ?ref=CODIGO a um link da loja (mantem os outros parametros). Retorna null se o link for invalido. */
export function linkComRef(url: string, codigo: string, origem: string): string | null {
  try {
    const u = new URL(url.trim(), origem);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    u.searchParams.set('ref', codigo);
    return u.toString();
  } catch {
    return null;
  }
}

/** Sugestao de codigo a partir do nome: "Ana Souza" -> "ANASOUZA" (3 a 20 letras/numeros). */
export function sugerirCodigo(nome: string): string {
  const base = (nome ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 16);
  return base.length >= 3 ? base : '';
}

/** Mensagens das funcoes do banco (raise exception '<chave>'). */
const ERROS: Record<string, string> = {
  nao_autenticado: 'Sua sessão expirou. Entre de novo.',
  nome_invalido: 'Informe seu nome (2 a 80 letras).',
  pix_invalido: 'Chave Pix muito longa. Confira e tente de novo.',
  aceite_obrigatorio: 'Para participar, aceite as regras do programa.',
  codigo_invalido: 'O código precisa ter de 3 a 20 letras ou números, sem espaços.',
  codigo_em_uso: 'Esse código já está em uso. Tente outro.',
  nao_afiliado: 'Complete seu cadastro de afiliado primeiro.',
  bloqueado: 'Seu cadastro de afiliado está bloqueado. Fale com a gente.',
  sem_pix: 'Cadastre sua chave Pix antes de pedir o saque.',
  saque_pendente: 'Você já tem um saque em andamento. Assim que ele for pago, peça o próximo.',
  abaixo_minimo: 'O saldo disponível ainda não chegou ao mínimo para saque.',
};

export function mensagemErroAfiliado(err: unknown): string {
  const msg = err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : '';
  for (const [chave, texto] of Object.entries(ERROS)) {
    if (msg.includes(chave)) return texto;
  }
  if (/fetch|network|Failed/i.test(msg)) return 'Sem conexão. Tente de novo.';
  return 'Não foi possível concluir agora. Tente de novo em instantes.';
}
