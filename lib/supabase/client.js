import { createBrowserClient } from '@supabase/ssr';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && key);

let client = null;

export function getSupabaseBrowser() {
  if (!isSupabaseConfigured) {
    throw new Error('NOT_CONFIGURED');
  }
  if (!client) {
    client = createBrowserClient(url, key);
  }
  return client;
}
