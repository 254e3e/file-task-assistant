import { createFileRoute } from '@tanstack/react-router';
import { customerRequest } from '@/lib/customer-request.server';

// Customers set their own profile photo. The browser sends a small square JPEG;
// it is stored under catalog-images/avatars/ and served through /uploads like other pictures.
const AVATAR_URL = /^\/uploads\/(avatars\/[\w-]+\.jpg)$/;
const MAX_BYTES = 600 * 1024;
const noStore = { 'Cache-Control': 'no-store' };

async function signedIn(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return { error: new Response(null, { status: 403 }) } as const;
  const account = await customerRequest(request);
  if (!account) return { error: new Response(null, { status: 401 }) } as const;
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data } = await supabaseAdmin.auth.admin.getUserById(account.user.id);
  const meta = (data.user?.user_metadata ?? {}) as Record<string, unknown>;
  return { account, admin: supabaseAdmin, meta } as const;
}

async function setAvatar(ctx: Exclude<Awaited<ReturnType<typeof signedIn>>, { error: Response }>, url: string | null) {
  const old = typeof ctx.meta['avatar_url'] === 'string' ? AVATAR_URL.exec(ctx.meta['avatar_url'])?.[1] : undefined;
  const { error } = await ctx.admin.auth.admin.updateUserById(ctx.account.user.id, { user_metadata: { ...ctx.meta, avatar_url: url } });
  if (error) throw error;
  if (old) await ctx.admin.storage.from('catalog-images').remove([old]).catch(() => undefined);
}

export const Route = createFileRoute('/api/customer-avatar')({ server: { handlers: {
  POST: async ({ request }) => {
    const ctx = await signedIn(request);
    if ('error' in ctx) return ctx.error;
    try {
      const bytes = new Uint8Array(await request.arrayBuffer());
      if (!bytes.length || bytes.length > MAX_BYTES || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
        return Response.json({ message: 'Please choose a different photo.' }, { status: 400, headers: noStore });
      }
      const key = `avatars/${ctx.account.user.id}-${Date.now().toString(36)}.jpg`;
      const { error } = await ctx.admin.storage.from('catalog-images').upload(key, bytes, { contentType: 'image/jpeg', upsert: true });
      if (error) throw error;
      const avatar_url = `/uploads/${key}`;
      await setAvatar(ctx, avatar_url);
      return Response.json({ avatar_url }, { headers: noStore });
    } catch (e) {
      console.error('[customer-avatar] save failed', e);
      return Response.json({ message: 'Could not save your photo. Please try again.' }, { status: 500, headers: noStore });
    }
  },
  DELETE: async ({ request }) => {
    const ctx = await signedIn(request);
    if ('error' in ctx) return ctx.error;
    try { await setAvatar(ctx, null); return Response.json({ avatar_url: null }, { headers: noStore }); }
    catch (e) { console.error('[customer-avatar] remove failed', e); return Response.json({ message: 'Could not remove your photo.' }, { status: 500, headers: noStore }); }
  },
} } });
