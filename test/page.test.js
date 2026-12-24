import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { play, loadSim, PLANT_IDS } from './sim.js';

const site = f => new URL(f === 'index.html' ? '../index.html' : `../public/${f}`, import.meta.url);
const html = readFileSync(site('index.html'), 'utf8'), app = readFileSync(site('app.js'), 'utf8');

test('index.html loads every script, in dependency order, and each file exists', () => {
  const srcs = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(srcs, ['models.js', 'content.js', 'plants.js', 'engine.js', 'app.js']);
  for (const s of srcs) assert.ok(existsSync(site(s)), s);
});

test("every element the app looks up by id exists in index.html", () => {
  const ids = new Set([...app.matchAll(/\$\('([\w-]+)'\)/g)].map(m => m[1]));
  const missing = [...ids].filter(id => !html.includes(`id="${id}"`));
  assert.deepEqual(missing, []);
});

// An element stand-in that accepts any property or call, so draw() can run without a DOM.
const stub = () => new Proxy(function () {}, {
  get: (t, k) => k === 'children' ? [] : k === Symbol.iterator ? [][Symbol.iterator] : k === Symbol.toPrimitive ? () => 0 : (t[k] ??= stub()),
  set: (t, k, v) => { t[k] = v; return true; }, apply: () => stub(),
});

for (const id of PLANT_IDS) {
  test(`${id}: draw() only touches ids its svg defines, through a whole replay`, () => {
    const { PLANTS } = loadSim(), svg = PLANTS[id].svg(), asked = new Set();
    const q = k => { asked.add(k); return svg.includes(`id="${k}"`) ? stub() : null; };
    let n = 0;
    play(id, 'replay', { each: r => { if (n++ % 50 === 0) PLANTS[id].draw(q, r.s, r.L, r.F, 0.016); } });
    const missing = [...asked].filter(k => !svg.includes(`id="${k}"`));
    assert.deepEqual(missing, []);
  });
}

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
