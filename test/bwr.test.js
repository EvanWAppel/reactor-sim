import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play, loadSim, clockAt } from './sim.js';

const { M } = loadSim(), at = (h, m, day = 0) => clockAt(M.bwr, h, m, 0, day);

test('normal operation holds steady', () => {
  const o = play('bwr', 'normal', { until: 20000 });
  assert.deepEqual(o.labels, ['Normal']);
});

test('replay: quake, wave, blackout, meltdown, hydrogen explosion next afternoon', () => {
  const o = play('bwr', 'replay');
  assert.deepEqual(o.labels, ['Normal', 'Shut down', 'Station blackout', 'Core uncovered', 'Meltdown', 'Building destroyed']);
  assert.ok(Math.abs(o.first['Station blackout'] - at(15, 37)) < 300, 'blackout ~15:37');
  assert.ok(Math.abs(o.first['Building destroyed'] - at(15, 36, 1)) < 3600, 'explosion ~15:36 on 12 March');
  assert.ok(o.s.melt > 0.95, '"essentially all of Unit 1 melted"');
});

test('take-over with no action still melts down', () => {
  assert.equal(play('bwr', 'key').final[1], 'Meltdown');
});

test('tries end the way their text says', () => {
  const wall = play('bwr', 0);    // 15 m sea defence: generators keep running
  assert.equal(wall.final[1], 'Shut down');
  assert.ok(!wall.s.black);
  const fast = play('bwr', 1);    // vent and add water at once: core stays covered
  assert.ok(fast.worst[0] < 2, fast.worst[1]);
  const slow = play('bwr', 2);    // slow recirculation: power falls
  assert.deepEqual(slow.labels, ['Normal']);
  assert.ok(slow.s.n < 0.9);
});

test('design fixes', () => {
  const high = play('bwr', 'replay', { fixes: { high: 1 } });
  assert.equal(high.final[1], 'Shut down');
  const open = play('bwr', 'replay', { fixes: { failopen: 1 } });
  assert.ok(open.worst[0] < 2, open.worst[1]);
  const base = play('bwr', 'replay'), vent = play('bwr', 'replay', { fixes: { vent: 1 } });
  assert.ok(!vent.s.boom, 'filtered vent prevents the explosion');
  assert.ok(vent.s.rad < base.s.rad / 10, `release ${vent.s.rad} vs ${base.s.rad}`);
});

test('clock shows the date, so the next-day explosion does not read as earlier', () => {
  let shown;
  play('bwr', 'replay', { each: r => { if (r.s.boom && !shown) shown = r.clock(); } });
  assert.match(shown, /^12 Mar 15:\d\d$/);
  const { Run } = loadSim(), run = new Run('bwr', {});
  run.load('replay');
  assert.match(run.clock(), /^11 Mar 14:30$/);
});
