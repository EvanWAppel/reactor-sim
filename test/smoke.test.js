import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSim, PLANT_IDS } from './sim.js';

test('site scripts load into one context and expose every plant', () => {
  const { M, R, Run } = loadSim();
  assert.equal(typeof Run, 'function');
  for (const id of PLANT_IDS) {
    assert.ok(M[id], `model ${id}`);
    assert.ok(R[id], `content ${id}`);
  }
  assert.deepEqual(Object.keys(R), PLANT_IDS);
});

test('each load is a fresh context, so runs cannot leak state', () => {
  const a = loadSim(), b = loadSim();
  a.M.tmi.dt = 99;
  assert.notEqual(b.M.tmi.dt, 99);
});
