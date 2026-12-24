import { test } from 'vitest';
import assert from 'node:assert/strict';
import { play, loadSim, clockAt } from './sim.js';

const { M } = loadSim(), at = (h, m, s) => clockAt(M.rbmk, h, m, s, h < 12 ? 1 : 0);

test('normal operation: regulator holds power steady', () => {
  const o = play('rbmk', 'normal', { until: 3000 });
  assert.deepEqual(o.labels, ['Normal']);
});

test('replay: low-power test and AZ-5 destroy the reactor at 01:23', () => {
  const o = play('rbmk', 'replay');
  assert.deepEqual(o.labels, ['Normal', 'Low power', 'Unstable', 'Rods moving', 'Power surge', 'Reactor destroyed']);
  assert.ok(Math.abs(o.first['Rods moving'] - at(1, 23, 40)) <= 1, 'AZ-5 at 01:23:40');
  const boom = o.first['Reactor destroyed'];
  assert.ok(boom > at(1, 23, 40) && boom < at(1, 23, 48), 'explosion within seconds of AZ-5');
  assert.ok(o.s.peak >= 100, 'power surges to ~100x');
  assert.ok(o.logs.some(l => l.includes('graphite tips')));
});

test('take-over with no action: unstable, but no surge', () => {
  const o = play('rbmk', 'key');
  assert.equal(o.final[1], 'Unstable');
  assert.ok(o.worst[0] < 3);
});

test('tries end the way their text says', () => {
  for (const i of [0, 1, 2]) {
    const o = play('rbmk', i);
    assert.equal(o.final[1], 'Shut down', `try ${i}`);
    assert.ok(o.worst[0] < 3, `try ${i}: ${o.worst[1]}`);
  }
});

for (const fix of ['tips', 'lowvoid', 'interlock']) {
  test(`design fix ${fix} turns the replay into a clean shutdown`, () => {
    const o = play('rbmk', 'replay', { fixes: { [fix]: 1 } });
    assert.equal(o.final[1], 'Shut down');
    assert.ok(!o.s.gone);
  });
}

test('tipRisk: graphite tips threaten a surge only with few rods in and neither fix on', async () => {
  const { tipRisk } = await import('../src/sim/plants/rbmk');
  const calm = { scram: 0 }, few = { rods: 18 }, many = { rods: 30 };
  assert.equal(tipRisk(calm, few, {}), true);
  assert.equal(tipRisk(calm, many, {}), false);
  assert.equal(tipRisk(calm, few, { tips: 1 }), false, 'redesigned rods remove the risk');
  assert.equal(tipRisk(calm, few, { lowvoid: 1 }), false, 'less steam reactivity removes the risk');
  assert.equal(tipRisk({ scram: 1 }, few, {}), false, 'no longer a risk once the scram has started');
});
