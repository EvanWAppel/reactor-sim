import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play, loadSim, clockAt } from './sim.js';

const { M } = loadSim(), at = (h, m) => clockAt(M.tmi, h, m);

test('normal operation holds steady at full power', () => {
  const o = play('tmi', 'normal', { until: 13500 });
  assert.deepEqual(o.labels, ['Normal']);
  assert.ok(Math.abs(o.s.n - 1) < 0.05, `power ${o.s.n}`);
});

test('replay: stuck relief valve leads to core damage, in the 1979 order', () => {
  const o = play('tmi', 'replay');
  assert.deepEqual(o.labels, ['Normal', 'Shut down', 'Losing water', 'Core uncovered', 'Core damage']);
  assert.equal(o.s.stuck, 2, 'relief valve stuck open');
  assert.ok(o.first['Shut down'] < at(4, 2), 'reactor trips in the first minutes');
  assert.ok(o.first['Core uncovered'] > at(5, 0) && o.first['Core uncovered'] < at(6, 0));
  assert.ok(o.first['Core damage'] < at(6, 22), 'damage before the backup valve is shut at 6:22');
  assert.ok(o.s.melt > 0.4 && o.s.melt < 0.75, `"roughly half melted", got ${o.s.melt}`);
  assert.ok(o.logs.some(l => l.includes('sticks open')));
});

test('take-over with no action: emergency cooling left running keeps the core covered', () => {
  const o = play('tmi', 'key');
  assert.ok(o.worst[0] < 2, o.worst[1]);
});

test('tries end the way their text says', () => {
  const leave = play('tmi', 0);   // leave emergency cooling alone: core stays covered
  assert.ok(leave.worst[0] < 2, leave.worst[1]);
  const close = play('tmi', 1);   // close the backup valve after 20 minutes
  assert.equal(close.final[1], 'Shut down');
  assert.ok(close.worst[0] < 2);
  const slow = play('tmi', 2);    // slow pumps at full power: power falls by itself, stays normal
  assert.deepEqual(slow.labels, ['Normal']);
  assert.ok(slow.s.n < 0.98, `power should fall, got ${slow.s.n}`);
});

for (const fix of ['autoblock', 'interlock']) {
  test(`design fix ${fix} saves the core in the replay`, () => {
    const o = play('tmi', 'replay', { fixes: { [fix]: 1 } });
    assert.equal(o.final[1], 'Shut down');
    assert.ok(o.worst[0] < 2, o.worst[1]);
    assert.ok(o.logs.some(l => l.startsWith('Design fix')));
  });
}
