import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { config } from './config';

/**
 * Cliente Supabase COM sessao, usado so na area do afiliado (/afiliados).
 * A loja continua usando getSupabase() (sem sessao). Chave de armazenamento
 * propria para nao misturar com outros apps no mesmo navegador.
 */
let client: SupabaseClient | null = null;

export function getSupabaseAuth(): SupabaseClient {
  if (!client) {
    client = createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'broo-afiliado-auth' },
    });
  }
  return client;
}
