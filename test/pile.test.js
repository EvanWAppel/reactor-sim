import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './sim.js';

const H = 3600;

test('normal operation: fans cool the pile', () => {
  assert.deepEqual(play('pile', 'normal', { until: 48 * H }).labels, ['Normal']);
});

test('replay: anneal, hidden fire, fire spreads, put out, pile lost', () => {
  const o = play('pile', 'replay');
  assert.deepEqual(o.labels, ['Normal', 'Warming up', 'Anneal in progress', 'Annealed safely', 'Hot spot', 'Hidden fire', 'Reactor on fire', 'Fire out, pile lost']);
  assert.ok(o.s.out && o.s.wet, 'fire put out with water');
  assert.ok(o.logs.some(l => l.includes('No thermocouple')));
});

test('take-over with no action: the fire keeps burning', () => {
  assert.equal(play('pile', 'key').final[1], 'Reactor on fire');
});

test('tries end the way their text says', () => {
  const base = play('pile', 'replay').s.rad;
  const gentle = play('pile', 0);  // anneal once: nothing burns
  assert.equal(gentle.final[1], 'Annealed safely');
  assert.ok(!gentle.s.lit && !gentle.s.out);
  const airOff = play('pile', 1);  // air off at first sight: release a small part of the replay's
  assert.ok(airOff.s.rad < base * 0.2, `${airOff.s.rad} vs ${base}`);
  const moreAir = play('pile', 2); // more air makes it worse
  assert.equal(moreAir.final[1], 'Reactor on fire');
  assert.ok(moreAir.s.rad > base, `${moreAir.s.rad} vs ${base}`);
});

test('design fixes', () => {
  const co2 = play('pile', 'replay', { fixes: { co2: 1 } });
  assert.ok(!co2.s.lit && !co2.s.out, 'nothing can burn');
  const nofilter = play('pile', 'replay', { fixes: { nofilter: 1 } });
  assert.equal(nofilter.final[1], 'Fire out, pile lost', 'filters change the release text, not the fire');
});
