import { test } from 'vitest';
import assert from 'node:assert/strict';
import { play } from './sim.js';
import { PLANT_IDS } from '../src/sim/index';

// v1 printed each log time by setting run.s.t to the entry's time and calling clock().
for (const id of PLANT_IDS) {
  test(`${id}: clock(t) prints a log time exactly as v1's rewind did`, () => {
    const { run } = play(id, 'replay');
    assert.ok(run.logs.length > 2);
    for (const e of run.logs) {
      const keep = run.s.t; run.s.t = e.t; const v1 = run.clock(); run.s.t = keep;
      assert.equal(run.clock(e.t), v1, `${id}: log at t=${e.t}`);
    }
    assert.equal(run.clock(), run.clock(run.s.t));
  });
}
