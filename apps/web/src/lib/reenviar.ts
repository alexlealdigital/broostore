import { config } from './config';

/** Pede à API para reenviar as compras digitais deste e-mail (links novos). A resposta é sempre neutra. */
export async function pedirReenvio(email: string): Promise<'ok' | 'limite' | 'erro'> {
  try {
    const r = await fetch(`${config.apiUrl}/api/download/reenviar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim().toLowerCase() }),
    });
    if (r.status === 429) return 'limite';
    return r.ok ? 'ok' : 'erro';
  } catch {
    return 'erro';
  }
}
