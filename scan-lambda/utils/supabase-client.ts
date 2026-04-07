// scan-lambda/utils/supabase-client.ts
// Supabase admin client for Lambda — uses service role key to bypass RLS

import { createClient } from '@supabase/supabase-js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyClient = ReturnType<typeof createClient<any>>;

let _client: AnyClient | null = null;

export function getSupabase(): AnyClient {
  if (!_client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY required');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    _client = createClient<any>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return _client;
}
