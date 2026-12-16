// Rebuilds public/storefront-bundle.css after any bundled add-on stylesheet changes: `node scripts/build-storefront-css.mjs`
import { readFileSync, writeFileSync } from 'node:fs';
const files = JSON.parse(readFileSync(new URL('../src/lib/storefront-css-bundle.json', import.meta.url), 'utf8'));
const text = files.map((name) => `/* ${name} */\n${readFileSync(new URL('../public/' + name, import.meta.url), 'utf8').trim()}\n`).join('\n');
writeFileSync(new URL('../public/storefront-bundle.css', import.meta.url), text);
console.log('storefront-bundle.css', text.length, 'bytes from', files.length, 'files');
