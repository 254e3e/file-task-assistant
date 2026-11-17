import { createFileRoute } from '@tanstack/react-router';
import { customerRequest } from '@/lib/customer-request.server';
import { z } from 'zod';

export const Route = createFileRoute('/api/customer')({ server: { handlers: {
  POST: async ({ request }) => {
    if (request.headers.get('origin') !== new URL(request.url).origin) return new Response(null, { status: 403 });
    try {
      const account = await customerRequest(request);
      if (!account) return new Response(null, { status: 401 });
      const input = z.object({ full_name: z.string().trim().min(2).max(120), phone: z.string().trim().min(6).max(30) }).parse(await request.json());
      const { error } = await account.client.from('profiles').update(input).eq('id', account.user.id);
      if (error) throw error;
      return Response.json({ saved: true }, { headers: { 'Cache-Control': 'no-store' } });
    } catch { return Response.json({ message: 'Unable to save your profile.' }, { status: 400 }); }
  },
} } });