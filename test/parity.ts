// Holds the TypeScript port to the v1 scripts: both run the same plant in lockstep and every
// tick's full state must match exactly. Temporary: goes away with public/*.js in T-V03.
import assert from 'node:assert/strict';
import { loadSim } from './sim.js';
import { Run } from '../src/sim/engine';
import type { PlantId } from '../src/sim/index';
import type { RunKind } from '../src/sim/engine';
import type { Fixes } from '../src/sim/types';

export interface Case { kind: RunKind; fixes: Fixes; until?: number; label: string }

export function cases(id: PlantId): Case[] {
  const { R } = loadSim(), r = R[id];
  return [
    { kind: 'normal', fixes: {}, until: id === 'pile' ? 48 * 3600 : Math.min(r.end, 20000), label: 'normal' },
    { kind: 'replay', fixes: {}, label: 'replay' },
    { kind: 'key', fixes: {}, label: 'key' },
    ...r.tries.map((t: { label: string }, i: number) => ({ kind: i, fixes: {}, label: `try ${i}: ${t.label}` })),
    ...r.fixes.map(([k]: [string]) => ({ kind: 'replay' as const, fixes: { [k]: 1 }, label: `replay + fix ${k}` })),
  ];
}

const snap = (x: unknown) => JSON.stringify(x);
// Content outputs the page shows each frame, from either implementation.
const shown = (run: { r: any; s: any; L: any; F: any }, legacy: boolean) => snap({ // eslint-disable-line @typescript-eslint/no-explicit-any
  gauges: legacy ? run.r.gauges(run.s, run.L) : run.r.gauges(run.s, run.L, run.F),
  trends: run.r.trends.map((q: { f(s: unknown, L: unknown): number; fmt(v: number): string }) => { const v = q.f(run.s, run.L); return [v, q.fmt(v)]; }),
  balance: run.r.balance.rows(run.s, run.L),
});

export function assertParity(id: PlantId, c: Case) {
  const { Run: OldRun } = loadSim();
  const a = new OldRun(id, c.fixes), b = new Run(id, c.fixes);
  a.load(c.kind); b.load(c.kind);
  const end = c.until ?? a.end;
  const same = (where: string) => {
    assert.equal(snap(b.s), snap(a.s), `${id}/${c.label}: state differs ${where}`);
    assert.equal(snap(b.L), snap(a.L), `${id}/${c.label}: levers differ ${where}`);
    assert.equal(snap(b.logs), snap(a.logs), `${id}/${c.label}: log differs ${where}`);
    assert.equal(snap(b.m.verdict(b.s, b.L)), snap(a.m.verdict(a.s, a.L)), `${id}/${c.label}: verdict differs ${where}`);
    assert.equal(b.say, a.say, `${id}/${c.label}: narration differs ${where}`);
  };
  same('after load');
  assert.equal(b.end, a.end); assert.equal(b.say, a.say); assert.equal(b.clock(), a.clock());
  let n = 0;
  while (a.s.t < end) {
    a.tick(); b.tick(); n++;
    same(`at t=${a.s.t} (tick ${n})`);
    if (n % 50 === 0) assert.equal(shown(b, false), shown(a, true), `${id}/${c.label}: page outputs differ at t=${a.s.t}`);
  }
  assert.equal(shown(b, false), shown(a, true), `${id}/${c.label}: page outputs differ at end`);
  assert.equal(snap(b.hist), snap(a.hist), `${id}/${c.label}: history differs`);
  assert.equal(b.clock(), a.clock());
  assert.ok(n > 0, 'ran at least one tick');
}

// The page drives runs through advance() (real-time pacing) and touch() (taking the controls),
// not tick(). Run both implementations frame by frame with the clock frozen, so the per-frame
// time budget never cuts a frame short and the two stay deterministic.
export function assertPacedParity(id: PlantId, kind: RunKind, { frames = 600, touchAt = 200, speed = 3 } = {}) {
  const { Run: OldRun } = loadSim();
  const a = new OldRun(id, {}), b = new Run(id, {});
  a.load(kind); b.load(kind);
  const fields = (r: { s: unknown; L: unknown; over: boolean; end: number; took: unknown; say: unknown; hold: number; i: number; rateNow: number }) =>
    snap({ s: r.s, L: r.L, over: r.over, end: r.end, took: r.took, say: r.say, hold: r.hold, i: r.i, rateNow: r.rateNow });
  for (let f = 0; f < frames && !a.over; f++) {
    if (f === touchAt) { a.touch(); b.touch(); }
    a.advance(1 / 60, speed); b.advance(1 / 60, speed);
    assert.equal(fields(b), fields(a), `${id}/${String(kind)}: paced run differs at frame ${f}`);
  }
  assert.equal(snap(b.hist), snap(a.hist), `${id}/${String(kind)}: paced history differs`);
}

/** Everything static the page shows (functions stripped), for a one-off deep comparison. */
export const staticOf = (x: unknown) => JSON.stringify(x, (_k, v) => (typeof v === 'function' ? undefined : v));
