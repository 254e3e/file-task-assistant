// cPanel "Application startup file". Loads the real (ES module) server.
import('./server.js').catch((e) => { console.error('[startup] failed:', e); process.exit(1); });
