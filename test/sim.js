// Loads site/*.js the way the browser does (shared global scope, in page order) and runs plants headless.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SITE = new URL('../site/', import.meta.url);
const FILES = ['models.js', 'content.js', 'plants.js', 'engine.js'];
export const PLANT_IDS = ['tmi', 'rbmk', 'bwr', 'pile', 'sl1'];

export function loadSim() {
  const ctx = vm.createContext({ console });
  for (const f of FILES) vm.runInContext(readFileSync(new URL(f, SITE), 'utf8'), ctx, { filename: f });
  // Top-level const/class live in the context's script scope, not on its global object.
  return vm.runInContext('({ M, R, Run, PLANTS, PATTERNS, PRINCIPLES, SOURCES })', ctx);
}

// Numbers in the state that went NaN or infinite, by key.
const broken = s => Object.entries(s).filter(([, v]) => typeof v === 'number' && !Number.isFinite(v)).map(([k]) => k);

// Run a plant from load to its end (or `until` sim seconds for open-ended runs) by stepping
// the engine directly, with no real-time pacing. Returns what the page would have shown.
// `before(run)` runs once after load, `each(run)` after every tick (return true to stop early).
export function play(id, kind, { fixes = {}, until, before, each } = {}) {
  const { Run, M } = loadSim();
  const run = new Run(id, fixes);
  run.load(kind);
  before?.(run);
  const end = until ?? run.end;
  if (!Number.isFinite(end)) throw new Error(`${id}/${kind} has no end; pass until`);
  let top = run.m.verdict(run.s, run.L), labels = new Set([top[1]]);
  while (run.s.t < end) {
    run.tick();
    const bad = broken(run.s);
    if (bad.length) throw new Error(`${id}/${kind} state went non-finite at t=${run.s.t}: ${bad.join(', ')}`);
    const v = run.m.verdict(run.s, run.L);
    labels.add(v[1]);
    if (v[0] > top[0]) top = v;
    if (each?.(run)) break;
  }
  return { run, s: run.s, L: run.L, M, final: run.m.verdict(run.s, run.L), worst: top, labels, logs: run.logs.map(e => e.text).reverse() };
}
