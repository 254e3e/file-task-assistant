import { createServerFn } from '@tanstack/react-start';
import { getCookie, setCookie, setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';

// The cookie is never supplied by a form; cPanel receives only server-validated session binding.
export const adminOtpRecovery = createServerFn({ method: 'POST' })
  .inputValidator((v: unknown) => z.object({
    action: z.enum(['request', 'verify', 'complete']), kind: z.enum(['username', 'password']),
    code: z.string().max(6).optional(), value: z.string().max(72).optional(), confirm: z.string().max(72).optional(),
  }).strict().parse(v))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    if (import.meta.env.DEV) return (await import('./otp-preview.server')).previewAdminRecovery(data);
    let session = getCookie('cm_admin_recovery');
    if (!session || !/^[a-f0-9]{64}$/.test(session)) {
      if (data.action !== 'request') throw new Error('Request a new verification code.');
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      session = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
      setCookie('cm_admin_recovery', session, { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: 900 });
    }
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const result = await supabaseAdmin.functions.invoke('admin-otp-recovery', { body: { ...data, session } });
    if (result.error || !result.data) throw new Error('Email OTP recovery is available on the cPanel website. SMTP delivery is not available in this preview.');
    if (result.data.error) throw new Error(String(result.data.error));
    return { ok: true, stage: String(result.data.stage), resendAfter: Number(result.data.resendAfter ?? 0), demoCode: '' };
  });