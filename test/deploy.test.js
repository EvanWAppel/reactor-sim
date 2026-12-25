import { test, onTestFinished } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';

// wrangler.jsonc allows comments; strip whole-line ones before parsing.
const cfg = JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, ''));

test('Workers config builds with Vite and serves dist/ as static assets, with no Worker script', () => {
  assert.equal(cfg.name, 'reactor-sim');
  assert.equal(cfg.build.command, 'npm run build');
  assert.equal(cfg.assets.directory, './dist');
  assert.equal(cfg.main, undefined, 'a Worker script would bypass _headers');
  assert.equal(cfg.assets.binding, undefined, 'binding is only valid with a Worker script');
  assert.match(cfg.compatibility_date, /^\d{4}-\d{2}-\d{2}$/);
});

test('PR builds can run `wrangler preview`, which needs a previews block (empty is fine)', () => {
  assert.deepEqual(cfg.previews, {});
});

test('vite build produces the whole site, _headers included, with the v1 styles untouched', async () => {
  const out = mkdtempSync(join(tmpdir(), 'reactor-sim-build-'));
  onTestFinished(() => rmSync(out, { recursive: true, force: true }));
  await build({ logLevel: 'silent', build: { outDir: out, emptyOutDir: true } });
  for (const f of ['index.html', '_headers', 'favicon.svg']) assert.ok(existsSync(join(out, f)), `dist/${f}`);
  const html = readFileSync(join(out, 'index.html'), 'utf8');
  const js = [...html.matchAll(/<script type="module" crossorigin src="\/(assets\/[\w.-]+\.js)"><\/script>/g)].map(m => m[1]);
  const css = [...html.matchAll(/<link rel="stylesheet" crossorigin href="\/(assets\/[\w.-]+\.css)">/g)].map(m => m[1]);
  assert.equal(js.length, 1, 'one bundled module script');
  assert.equal(css.length, 1, 'one bundled stylesheet');
  assert.ok(existsSync(join(out, js[0])) && existsSync(join(out, css[0])));
  assert.doesNotMatch(html, /<script>|<script [^>]*>[^<]+<\/script>| on[a-z]+="/, 'no inline script for the CSP to block');
  // Vite's CSS minifier would rewrite light-dark() and media-query syntax; the v1 rules must arrive as written.
  const rules = readFileSync(new URL('../src/app.css', import.meta.url), 'utf8').split('*/\n').slice(1).join('*/\n').trim();
  assert.ok(readFileSync(join(out, css[0]), 'utf8').includes(rules), 'app.css reaches dist/ verbatim');
  for (const f of ['models.js', 'content.js', 'plants.js', 'engine.js', 'app.js']) assert.ok(!existsSync(join(out, f)), `v1 ${f} no longer ships`);
});
