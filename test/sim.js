// Loads test/v1/*.js (the v1 scripts, kept as the parity oracle) the way the browser does (shared global scope, in page order) and runs plants headless.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { join } from 'node:path';
import { Run as TsRun } from '../src/sim/engine';

// A path, not a URL: under the jsdom test environment the global URL is jsdom's, which node:fs rejects.
const SITE = join(import.meta.dirname, 'v1');
const FILES = ['models.js', 'content.js', 'plants.js', 'engine.js'];
export const PLANT_IDS = ['tmi', 'rbmk', 'bwr', 'pile', 'sl1'];

export function loadSim() {
  const ctx = vm.createContext({ console, performance });
  for (const f of FILES) vm.runInContext(readFileSync(join(SITE, f), 'utf8'), ctx, { filename: f });
  // Top-level const/class live in the context's script scope, not on its global object.
  return vm.runInContext('({ M, R, Run, PLANTS, PATTERNS, PRINCIPLES, SOURCES })', ctx);
}

// Numbers in the state that went NaN or infinite, by key.
const broken = s => Object.entries(s).filter(([, v]) => typeof v === 'number' && !Number.isFinite(v)).map(([k]) => k);

// Run a plant on the TypeScript engine (src/sim) from load to its end (or `until` sim seconds for open-ended runs) by stepping
// the engine directly, with no real-time pacing. Returns what the page would have shown.
// `before(run)` runs once after load, `each(run)` after every tick (return true to stop early).
// `first` maps each verdict label to the sim second it first appeared, in order of appearance.
export function play(id, kind, { fixes = {}, until, before, each } = {}) {
  const run = new TsRun(id, fixes);
  run.load(kind);
  before?.(run);
  const end = until ?? run.end;
  if (!Number.isFinite(end)) throw new Error(`${id}/${kind} has no end; pass until`);
  let top = run.m.verdict(run.s, run.L);
  const first = { [top[1]]: run.s.t };
  while (run.s.t < end) {
    run.tick();
    const bad = broken(run.s);
    if (bad.length) throw new Error(`${id}/${kind} state went non-finite at t=${run.s.t}: ${bad.join(', ')}`);
    const v = run.m.verdict(run.s, run.L);
    if (!(v[1] in first)) first[v[1]] = run.s.t;
    if (v[0] > top[0]) top = v;
    if (each?.(run)) break;
  }
  return { run, s: run.s, L: run.L, final: run.m.verdict(run.s, run.L), worst: top, first, labels: Object.keys(first), logs: run.logs.map(e => e.text).reverse() };
}

// Sim seconds for a wall-clock time on the plant's clock, counting days past the start.
export const clockAt = (m, h, min = 0, sec = 0, day = 0) => day * 86400 + h * 3600 + min * 60 + sec - m.start;
