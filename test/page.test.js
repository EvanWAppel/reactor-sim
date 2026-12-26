import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const site = f => new URL(f === 'index.html' ? '../index.html' : `../public/${f}`, import.meta.url);
const html = readFileSync(site('index.html'), 'utf8');

test('index.html loads only the Svelte entry module, which exists', () => {
  const srcs = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(srcs, ['/src/main.ts']);
  assert.match(html, /<script type="module" src="\/src\/main.ts"><\/script>/);
  assert.ok(existsSync(new URL('../src/main.ts', import.meta.url)));
});

test('link previews: description, Open Graph, canonical, favicon', () => {
  for (const tag of ['name="description"', 'property="og:title"', 'property="og:description"', 'property="og:type"',
    'property="og:url" content="https://reactor-sim.evanappel.me/"', 'rel="canonical" href="https://reactor-sim.evanappel.me/"'])
    assert.ok(html.includes(tag), tag);
  const icon = html.match(/<link rel="icon" href="([^"]+)"/);
  assert.ok(icon && existsSync(site(icon[1])), 'favicon file exists');
});

test('_headers sets a CSP that allows only our scripts, and the page needs nothing more', () => {
  const h = readFileSync(site('_headers'), 'utf8');
  assert.match(h, /^\/\*$/m);
  const csp = h.match(/Content-Security-Policy: (.+)/)[1];
  assert.match(csp, /script-src 'self'(;|$)/);
  assert.match(csp, /frame-ancestors 'none'/);
  for (const k of ['X-Content-Type-Options: nosniff', 'Referrer-Policy:']) assert.ok(h.includes(k), k);
  assert.doesNotMatch(html, /<script>|<script [^>]*>[^<]+<\/script>| on[a-z]+="/, 'no inline script for the CSP to block');
  for (const [, origin] of html.matchAll(/(?:rel="stylesheet" href|<script src|<img src)="(https:\/\/[^/"]+)/g)) assert.ok(csp.includes(origin), `CSP allows ${origin}`);
});
