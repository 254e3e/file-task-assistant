// Brief start-up glitches (the server waking up, a page still compiling, a dropped
// connection) heal on a reload. Retry silently a couple of times within a short window
// before showing the error, so a real, persistent failure still surfaces.
export const RETRY_LIMIT = 2;
export const RETRY_WINDOW_MS = 30_000;

export function shouldAutoRetry(previous: { n: number; t: number } | null, now: number): boolean {
  if (!previous || now - previous.t > RETRY_WINDOW_MS) return true;
  return previous.n < RETRY_LIMIT;
}

/** Browser-only: records the attempt and schedules a reload. Returns false when retries are spent. */
export function scheduleAutoRetry(): boolean {
  try {
    const key = "cm-auto-retry:" + location.pathname;
    const now = Date.now();
    const raw = sessionStorage.getItem(key);
    const previous = raw ? (JSON.parse(raw) as { n: number; t: number }) : null;
    if (!shouldAutoRetry(previous, now)) return false;
    const n = previous && now - previous.t <= RETRY_WINDOW_MS ? previous.n + 1 : 1;
    sessionStorage.setItem(key, JSON.stringify({ n, t: now }));
    setTimeout(() => location.reload(), 900 * n);
    return true;
  } catch {
    return false;
  }
}

const RETRY_SCRIPT = `(function(){try{var k='cm-auto-retry:'+location.pathname,now=Date.now(),p=JSON.parse(sessionStorage.getItem(k)||'null'),fresh=!p||now-p.t>${RETRY_WINDOW_MS};if(!fresh&&p.n>=${RETRY_LIMIT})return;var n=fresh?1:p.n+1;sessionStorage.setItem(k,JSON.stringify({n:n,t:now}));document.documentElement.className='retrying';setTimeout(function(){location.reload()},900*n);}catch(e){}})();`;

export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>This page didn't load</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body { font: 15px/1.5 system-ui, -apple-system, sans-serif; background: #fafafa; color: #111; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 28rem; width: 100%; text-align: center; padding: 2rem; }
      h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
      p { color: #4b5563; margin: 0 0 1.5rem; }
      .actions { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: 0.5rem 1rem; border-radius: 0.375rem; font: inherit; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: #111; color: #fff; }
      .secondary { background: #fff; color: #111; border-color: #d1d5db; }
      .wait { display: none; color: #4b5563; }
      .retrying .wait { display: block; }
      .retrying .failed { display: none; }
    </style>
    <script>${RETRY_SCRIPT}</script>
  </head>
  <body>
    <div class="card">
      <p class="wait">Loading…</p>
      <div class="failed">
        <h1>This page didn't load</h1>
        <p>Something went wrong on our end. You can try refreshing or head back home.</p>
        <div class="actions">
          <button class="primary" onclick="location.reload()">Try again</button>
          <a class="secondary" href="/">Go home</a>
        </div>
      </div>
    </div>
  </body>
</html>`;
}
