import { test, vi, beforeEach, afterEach } from 'vitest';
import assert from 'node:assert/strict';
import { assertPacedParity, staticOf } from './parity';
import { loadSim } from './sim.js';
import { PLANTS, PLANT_IDS } from '../src/sim/index';
import { PATTERNS, PRINCIPLES, SOURCES } from '../src/sim/page';

beforeEach(() => { vi.spyOn(performance, 'now').mockReturnValue(0); });
afterEach(() => { vi.restoreAllMocks(); });

for (const id of PLANT_IDS) {
  for (const kind of ['replay', 'key', 0] as const) {
    test(`${id} paced parity (advance + touch): ${kind}`, () => assertPacedParity(id, kind));
  }
}

test('static content, models and page tables are identical to v1', () => {
  const v1 = loadSim();
  for (const id of PLANT_IDS) {
    assert.equal(staticOf(PLANTS[id].content), staticOf(v1.R[id]), `${id} content`);
    const { tipRisk: _t, ...m1 } = v1.M[id] ?? {}; // eslint-disable-line @typescript-eslint/no-unused-vars
    assert.equal(staticOf(PLANTS[id].model), staticOf(m1), `${id} model`);
  }
  assert.equal(staticOf(PATTERNS), staticOf(v1.PATTERNS));
  assert.equal(staticOf(PRINCIPLES), staticOf(v1.PRINCIPLES));
  assert.equal(staticOf(SOURCES), staticOf(v1.SOURCES));
});
