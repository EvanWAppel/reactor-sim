import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// wrangler.jsonc allows comments; strip whole-line ones before parsing.
const cfg = JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, ''));

test('Workers config serves site/ as static assets only, with no Worker script', () => {
  assert.equal(cfg.name, 'reactor-sim');
  assert.equal(cfg.assets.directory, './site');
  assert.equal(cfg.main, undefined, 'a Worker script would bypass _headers');
  assert.equal(cfg.assets.binding, undefined, 'binding is only valid with a Worker script');
  assert.match(cfg.compatibility_date, /^\d{4}-\d{2}-\d{2}$/);
});

test('PR builds can run `wrangler preview`, which needs a previews block (empty is fine)', () => {
  assert.deepEqual(cfg.previews, {});
});
