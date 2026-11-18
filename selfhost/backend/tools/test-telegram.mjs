// Sends one test message with TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID from .env.
import './env.mjs';
const token = String(process.env.TELEGRAM_BOT_TOKEN || '').trim(), chat = String(process.env.TELEGRAM_CHAT_ID || '').trim();
if (!token || !chat) { console.error('Fill TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in .env first.'); process.exit(1); }
try {
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text: '✅ Captain Marine UAE: test message. New-order alerts will arrive here.' }) });
  const j = await r.json().catch(() => ({}));
  if (j.ok) { console.log('Telegram test message sent. Check your Telegram.'); process.exit(0); }
  console.error('Telegram FAILED:', j.description || r.status);
  if (r.status === 401 || r.status === 404) console.error('-> TELEGRAM_BOT_TOKEN is wrong. Copy it again from @BotFather.');
  if (/chat not found/i.test(j.description || '')) console.error('-> TELEGRAM_CHAT_ID is wrong, or you have not pressed START in your bot yet.');
  process.exit(1);
} catch (e) { console.error('Telegram FAILED: cannot reach api.telegram.org —', e.message); process.exit(1); }
