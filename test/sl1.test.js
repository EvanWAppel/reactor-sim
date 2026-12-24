import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './sim.js';

test('normal operation: self-regulates near design power', () => {
  const o = play('sl1', 'normal', { until: 30 });
  assert.deepEqual(o.labels, ['Making power']);
  assert.ok(o.s.n > 0.5 && o.s.n < 6, `${o.s.n} MW`);
});

test('replay: rod yanked, prompt critical, ~130 MJ burst', () => {
  const o = play('sl1', 'replay');
  assert.deepEqual(o.labels, ['Shut down', 'Critical', 'Making power', 'Overpower', 'Reactor destroyed']);
  assert.ok(o.s.E > 120 && o.s.E < 140, `${o.s.E} MJ`);
  assert.ok(o.s.peak > 15e3 && o.s.peak < 25e3, `peak ${o.s.peak} MW`);
  assert.ok(o.logs.some(l => l.includes('nine feet')));
});

test('take-over with no action stays shut down', () => {
  assert.deepEqual(play('sl1', 'key').labels, ['Shut down']);
});

test('tries end the way their text says', () => {
  const slow = play('sl1', 0);  // 17.2 in slowly: critical, then self-regulates
  assert.equal(slow.final[1], 'Making power');
  assert.ok(slow.s.n < 6);
  const base = play('sl1', 'replay').s.E, motor = play('sl1', 1);  // 20 in at motor speed: wrecked, smaller burst
  assert.equal(motor.final[1], 'Reactor destroyed');
  assert.ok(motor.s.E < base / 2, `${motor.s.E} vs ${base}`);
  assert.deepEqual(play('sl1', 2).labels, ['Shut down']);  // shared-rod design: nothing happens
});

for (const fix of ['share', 'stop']) {
  test(`design fix ${fix} keeps the replay shut down`, () => {
    assert.deepEqual(play('sl1', 'replay', { fixes: { [fix]: 1 } }).labels, ['Shut down']);
  });
}
