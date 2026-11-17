import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

export async function customerRequest(request: Request) {
  const bearer = request.headers.get('authorization');
  if (!bearer?.startsWith('Bearer ')) return null;
  const url = process.env['SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) throw new Error('Customer service unavailable.');
  const client = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: {
    headers: { Authorization: bearer }, fetch: (input, init) => {
      const headers = new Headers(init?.headers); headers.set('apikey', key);
      return fetch(input, { ...init, headers });
    },
  } });
  const { data, error } = await client.auth.getUser(bearer.slice(7));
  if (error || !data.user) throw new Error('Invalid customer session.');
  return { client, user: data.user };
}