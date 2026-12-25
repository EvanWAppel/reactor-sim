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

test('vite build produces the whole site, _headers included, with the page untouched', async () => {
  const out = mkdtempSync(join(tmpdir(), 'reactor-sim-build-'));
  onTestFinished(() => rmSync(out, { recursive: true, force: true }));
  await build({ logLevel: 'silent', build: { outDir: out, emptyOutDir: true } });
  // While v1 lives in public/, the built page must be byte-identical to the source page.
  // (Vite's CSS minifier would otherwise rewrite light-dark() and media-query syntax.)
  assert.equal(readFileSync(join(out, 'index.html'), 'utf8'), readFileSync(new URL('../index.html', import.meta.url), 'utf8'));
  for (const f of ['index.html', '_headers', 'favicon.svg', 'models.js', 'content.js', 'plants.js', 'engine.js', 'app.js'])
    assert.ok(existsSync(join(out, f)), `dist/${f}`);
  const html = readFileSync(join(out, 'index.html'), 'utf8');
  for (const s of ['models.js', 'content.js', 'plants.js', 'engine.js', 'app.js']) assert.ok(html.includes(`src="${s}"`) || html.includes(`src="/${s}"`), `index.html still loads ${s}`);
});
