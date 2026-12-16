import { z } from 'zod';

export const registrationInput = z.object({
  full_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(30),
  email: z.string().trim().email().max(191),
  password: z.string().min(8).max(72),
  confirm: z.string(),
  consent: z.literal(true),
}).refine(input => input.password === input.confirm, { message: 'Passwords do not match.' });

export async function registerCustomer(request: Request) {
  const headers = { 'Cache-Control': 'no-store' };
  if (request.headers.get('origin') !== new URL(request.url).origin) return new Response(null, { status: 403, headers });
  try {
    const text = await request.text();
    if (text.length > 8000) return new Response(null, { status: 413, headers });
    const parsed = registrationInput.safeParse(JSON.parse(text));
    if (!parsed.success) return Response.json({ message: parsed.error.issues[0]?.message || 'Please check your details.' }, { status: 400, headers });
    const input = parsed.data;
    if (process.env['CM_REGISTRATION_FLOW'] !== '1') return Response.json({ supported: false }, { headers });
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    // cPanel creates the account and queues mail in one committed transaction.
    // Cloud keeps its existing signup until its historical-order protection can be migrated.
    const result = await supabaseAdmin.functions.invoke('register-customer', { body: {
      email: input.email, password: input.password, data: { full_name: input.full_name, phone: input.phone },
    } });
    if (result.error) {
      const context = result.error.context;
      if (context instanceof Response && context.status === 404) return Response.json({ supported: false }, { headers });
      const detail = context instanceof Response ? await context.json().catch(() => null) : null;
      return Response.json({ message: detail?.message || 'Registration unavailable. Please try again.' }, { status: context instanceof Response ? context.status : 503, headers });
    }
    if (result.data?.created !== true) return Response.json({ message: 'Registration unavailable. Please try again.' }, { status: 503, headers });
    // Never expose account details, passwords or session tokens in this reply.
    return Response.json({ created: true, otp_required: result.data.otp_required === true, email_status: result.data.email_status === 'queued' ? 'queued' : 'not_configured' }, { headers });
  } catch {
    return Response.json({ message: 'Please check your details and try again.' }, { status: 400, headers });
  }
}