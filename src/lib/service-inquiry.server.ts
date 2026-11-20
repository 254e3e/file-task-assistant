import { attachmentTypes, inquiryMessage } from './service-inquiry';

export async function submitInquiry(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return new Response(null, { status: 403 });
  try {
    if (Number(request.headers.get('content-length') || 0) > 6 * 1024 * 1024) return new Response(null, { status: 413 });
    const form = await request.formData();
    const row = inquiryMessage(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string')));
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`inquiry:${request.headers.get('cf-connecting-ip') || 'unknown'}:${row.email.toLowerCase()}`));
    const key = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
    const allowed = await db.rpc('allow_submission', { _key: key });
    if (allowed.error || !allowed.data) return Response.json({ message: 'Please try again later.' }, { status: 429 });
    const id = crypto.randomUUID();
    const file = form.get('attachment');
    let attachment: string | undefined;
    if (file instanceof File && file.size) {
      const ext = attachmentTypes[file.type];
      if (!ext || file.size > 5 * 1024 * 1024) return Response.json({ message: 'Choose a supported attachment under 5 MB.' }, { status: 400 });
      attachment = `${id}.${ext}`;
      const upload = await db.storage.from('form-attachments').upload(attachment, file, { contentType: file.type });
      if (upload.error) throw new Error('Attachment could not be stored');
      row.message += `\nAttachment: form-attachments/${attachment}`;
    }
    const result = await db.from('contact_messages').insert({ id, ...row });
    if (result.error) {
      if (attachment) await db.storage.from('form-attachments').remove([attachment]);
      throw new Error('Request could not be saved');
    }
    return Response.json({ saved: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ message: 'Please check your details and try again.' }, { status: 400 });
  }
}