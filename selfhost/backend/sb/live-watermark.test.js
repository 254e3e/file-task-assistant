import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readSettings, lookKey, tiles, renderWatermark, DEFAULTS } from './live-watermark.js';

const require = createRequire(import.meta.url);
let sharp = null;
try { sharp = require(process.env.SHARP_PATH || 'sharp'); } catch {}

test('old colourful or missing tone reads as medium grey; bad numbers fall back', () => {
  assert.equal(readSettings({ tone: 'color' }).tone, 'medium');
  assert.equal(readSettings({}).tone, 'medium');
  assert.equal(readSettings({ opacity: 5 }).opacity, DEFAULTS.opacity);
  assert.equal(readSettings({ tone: 'black', opacity: 0.3 }).tone, 'black');
});

test('every saved change gives a new look, so old copies are never served', () => {
  const a = readSettings({ opacity: 0.6 }), b = readSettings({ opacity: 0.61 }), c = readSettings({ opacity: 0.6, tone: 'dark' });
  assert.notEqual(lookKey(a), lookKey(b));
  assert.notEqual(lookKey(a), lookKey(c));
  assert.equal(lookKey(a), 'r2-0.6-11-160-0-medium');
});

test('bigger spacing puts fewer logos on a photo', () => {
  const near = tiles(1200, 1200, 0.5, readSettings({ spacing: 60 })).tiles.length;
  const far = tiles(1200, 1200, 0.5, readSettings({ spacing: 250 })).tiles.length;
  assert.ok(near > far);
});

test('watermark is drawn in grey only, never in colour', { skip: !sharp && 'sharp not installed' }, async () => {
  const photo = await sharp({ create: { width: 800, height: 600, channels: 3, background: '#ffffff' } }).jpeg().toBuffer();
  const logo = await sharp({ create: { width: 400, height: 200, channels: 4, background: { r: 230, g: 120, b: 20, alpha: 1 } } }).png().toBuffer();
  const out = await renderWatermark(sharp, photo, 'image/jpeg', readSettings({ opacity: 0.9, tone: 'dark' }), 0, logo);
  assert.equal(out.mime, 'image/jpeg');
  const { data, info } = await sharp(out.data).raw().toBuffer({ resolveWithObject: true });
  let marked = 0, coloured = 0;
  for (let i = 0; i < data.length; i += info.channels) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (r < 240) marked++;
    if (Math.max(r, g, b) - Math.min(r, g, b) > 24) coloured++;
  }
  assert.ok(marked > 1000, 'logos are visible');
  assert.equal(coloured, 0);
  const small = await renderWatermark(sharp, photo, 'image/jpeg', readSettings({}), 400, logo);
  assert.equal(small.mime, 'image/webp');
  assert.equal((await sharp(small.data).metadata()).width, 400);
});
