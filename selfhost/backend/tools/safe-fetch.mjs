// Some cPanel hosts (CloudLinux LVE) cap each process at ~4 GB of address space. Node's built-in fetch() starts a
// WebAssembly HTTP parser that reserves more than that, so the first outgoing request (Telegram, email checks,
// any external call) crashes the whole process with "Cannot allocate Wasm memory". When that limit is detected,
// fetch() is swapped for a version built on node:http/https, which needs no WebAssembly. Same API, same results.
import http from 'node:http';
import https from 'node:https';
import zlib from 'node:zlib';
import { Readable } from 'node:stream';

const wasmAvailable = (() => { try { new WebAssembly.Memory({ initial: 1 }); return true; } catch { return false; } })();
const abortError = (signal) => signal?.reason ?? new DOMException('This operation was aborted', 'AbortError');

export async function httpFetch(input, init, hops = 0) {
  const signal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
  const req = new Request(input, init);
  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new TypeError(`fetch failed: unsupported protocol ${url.protocol}`);
  const body = req.method === 'GET' || req.method === 'HEAD' ? null : Buffer.from(await req.arrayBuffer());
  const headers = {};
  req.headers.forEach((v, k) => { headers[k] = v; });
  if (!headers['accept-encoding']) headers['accept-encoding'] = 'gzip, deflate, br';
  if (!headers['user-agent']) headers['user-agent'] = 'node';
  if (body) headers['content-length'] = String(body.length);
  if (signal?.aborted) throw abortError(signal);

  return new Promise((resolve, reject) => {
    const lib = url.protocol === 'https:' ? https : http;
    const r = lib.request(url, { method: req.method, headers }, (res) => {
      const status = res.statusCode || 0;
      if ([301, 302, 303, 307, 308].includes(status) && res.headers.location && req.redirect !== 'manual') {
        res.resume();
        if (req.redirect === 'error') return reject(new TypeError('fetch failed: redirect not allowed'));
        if (hops >= 20) return reject(new TypeError('fetch failed: too many redirects'));
        const keep = status === 307 || status === 308;
        const next = new URL(res.headers.location, url).href;
        const method = keep ? req.method : req.method === 'HEAD' ? 'HEAD' : 'GET';
        const h = new Headers(req.headers);
        if (!keep) { h.delete('content-type'); h.delete('content-length'); }
        return resolve(httpFetch(next, { method, headers: h, body: keep ? body : undefined, signal, redirect: req.redirect }, hops + 1));
      }
      const enc = String(res.headers['content-encoding'] || '').toLowerCase().trim();
      let stream = res;
      if (enc === 'gzip' || enc === 'x-gzip') stream = res.pipe(zlib.createGunzip());
      else if (enc === 'deflate') stream = res.pipe(zlib.createInflate());
      else if (enc === 'br') stream = res.pipe(zlib.createBrotliDecompress());
      if (stream !== res) res.on('error', (e) => stream.destroy(e));
      const out = new Headers();
      for (const [k, v] of Object.entries(res.headers)) {
        if (v === undefined || (stream !== res && (k === 'content-encoding' || k === 'content-length'))) continue;
        if (Array.isArray(v)) v.forEach((x) => out.append(k, x)); else out.set(k, String(v));
      }
      const empty = req.method === 'HEAD' || [101, 204, 205, 304].includes(status);
      if (empty) res.resume();
      let response;
      try { response = new Response(empty ? null : Readable.toWeb(stream), { status, statusText: res.statusMessage || '', headers: out }); }
      catch (e) { res.destroy(); return reject(new TypeError('fetch failed', { cause: e })); }
      Object.defineProperty(response, 'url', { value: url.href });
      if (hops) Object.defineProperty(response, 'redirected', { value: true });
      resolve(response);
    });
    r.on('error', (e) => reject(signal?.aborted ? abortError(signal) : new TypeError('fetch failed', { cause: e })));
    if (signal) signal.addEventListener('abort', () => r.destroy(abortError(signal)), { once: true });
    r.end(body || undefined);
  });
}

// Touching Headers/Request/Response loads Node's HTTP library, which starts the WebAssembly parser in the background.
// Under the memory cap that background start fails and, unhandled, would stop the process. Headers/Request/Response
// themselves work fine without it, so that one specific failure is ignored (other errors are still logged).
if (!wasmAvailable) {
  process.on('unhandledRejection', (e) => {
    if (e instanceof RangeError && /wasm memory/i.test(e.message)) return;
    console.error('Unhandled promise rejection:', e);
  });
}

export const usingSafeFetch = !wasmAvailable || process.env.SAFE_FETCH === '1';
if (usingSafeFetch && !globalThis.fetch?.__safe) {
  const f = (input, init) => httpFetch(input, init);
  f.__safe = true;
  globalThis.fetch = f;
}
