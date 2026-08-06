import { createBrowserClient } from "@supabase/ssr";

/**
 * Retorna o client do Supabase se as variáveis de ambiente estiverem
 * configuradas. Caso contrário retorna null e o app roda em MODO DEMO
 * (auth + dados locais), para que você veja tudo funcionando na hora.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseEnabled = Boolean(url && anon);

export function getSupabase() {
  if (!supabaseEnabled) return null;
  return createBrowserClient(url!, anon!);
}
