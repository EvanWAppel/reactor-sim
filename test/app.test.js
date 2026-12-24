import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPage } from './page.js';
import { loadSim, PLANT_IDS } from './sim.js';

const { R } = loadSim();
const verdict = p => p.byId('verdict').textContent;

test('boots on Three Mile Island by default and keeps animating', () => {
  const p = loadPage();
  assert.equal(p.run.id, 'tmi');
  assert.equal(p.run.kind, 'normal');
  p.frames(60);
  assert.equal(verdict(p), 'Normal');
  assert.equal(p.byId('clock').textContent, 'Normal operation');
  assert.match(p.byId('tabs').innerHTML, /href="#chernobyl"/);
  const current = p.select('#tabs a').filter(a => a.attrs['aria-current'] === 'page').map(a => a.dataset.k);
  assert.deepEqual(current, ['tmi'], 'only the open plant is the current tab');
});

test('act buttons disable once they no longer apply', () => {
  const p = loadPage();
  const scram = () => p.select('[data-a]').find(b => b.dataset.a === 'scram');
  p.frames(2);
  assert.equal(scram().disabled, false);
  p.fire('click', p.button({ a: 'scram' }));
  p.frames(2);
  assert.equal(scram().disabled, true, 'cannot trip a reactor that has already tripped');
});

test('opens the plant named in the URL hash, then the remembered one', () => {
  assert.equal(loadPage({ hash: '#sl-1' }).run.id, 'sl1');
  assert.equal(loadPage({ stored: { id: 'pile' } }).run.id, 'pile');
});

test('switching tabs by hash rebuilds the page for that plant', () => {
  const p = loadPage();
  p.hashTo('#fukushima');
  assert.equal(p.run.id, 'bwr');
  assert.match(p.byId('ct').textContent, /^Fukushima, 2011/);
  assert.deepEqual(p.select('#tabs a').filter(a => a.attrs['aria-current']).map(a => a.dataset.k), ['bwr']);
  p.frames(30);
});

for (const id of PLANT_IDS) {
  const kinds = ['normal', 'replay', 'key', ...R[id].tries.map((_, i) => i)];
  test(`${id}: every mode paints and animates without throwing`, () => {
    const p = loadPage();
    p.sim.open(id);
    for (const kind of kinds) {
      p.fire('click', p.button({ m: String(kind) }));
      assert.equal(p.run.kind, kind);
      if (kind === 'key') p.fire('click', p.button({}, 'play'));  // take-over starts paused
      p.frames(120);
      assert.ok(verdict(p), `${id}/${kind} shows a verdict`);
      assert.ok(p.byId('say').children.length, `${id}/${kind} narrates`);
      const pressed = p.select('[data-m]').filter(b => b.attrs['aria-pressed'] === 'true').map(b => b.dataset.m);
      assert.deepEqual(pressed, [String(kind)], `${id}/${kind}: only the current mode button is pressed`);
      const forced = R[id].tries[kind]?.fix ?? [];
      for (const [f] of R[id].fixes) assert.equal(p.byId(`f-${f}`).checked, forced.includes(f), `${id}/${kind}: fix box ${f} matches the run`);
    }
  });

  test(`${id}: levers, buttons and design fixes all respond`, () => {
    const p = loadPage();
    p.sim.open(id);
    const lever = R[id].levers.find(l => !l.toggle), toggle = R[id].levers.find(l => l.toggle);
    p.fire('input', p.input({ r: lever.k }, lever.min));
    assert.equal(p.run.L[lever.k], lever.min);
    assert.equal(p.run.kind, 'free', 'touching a control leaves normal mode');
    p.fire('change');
    if (toggle) {
      const was = p.run.L[toggle.k];
      p.fire('click', p.button({ t: toggle.k }));
      assert.equal(p.run.L[toggle.k], was ? 0 : 1);
    }
    for (const [a] of R[id].acts) p.fire('click', p.button({ a }));
    p.frames(60);
    const [fix] = R[id].fixes[0];
    p.fire('input', p.input({ f: fix }, '', true));
    assert.equal(p.run.F[fix], 1, 'fix applied to the restarted run');
    assert.equal(p.byId(`f-${fix}`).checked, true, 'fix box stays ticked after the restart');
    p.fire('click', p.button({}, 'speed'));
    p.byId('blind').checked = true;
    p.fire('input', p.input({}, '', true, 'blind'));
    p.frames(30);
    assert.equal(p.byId('veil').hidden, false, 'blind mode covers the drawing');
    assert.equal(p.byId('verdict').hidden, true, 'blind mode hides the verdict');
    assert.equal(p.byId('tv0').textContent, 'Hidden', 'blind mode hides the trends');
  });
}

test('a replay runs to its end and offers to run again', () => {
  const p = loadPage();
  p.sim.open('sl1', 'replay');
  for (let i = 0; i < 400 && !p.run.over; i++) p.frames(25);
  assert.ok(p.run.over, 'SL-1 replay reaches its end in real-time frames');
  assert.equal(verdict(p), 'Reactor destroyed');
  assert.equal(p.byId('play').textContent, 'Run again');
});

test('remembers the open plant for next visit', () => {
  const p = loadPage();
  p.hashTo('#windscale');
  assert.deepEqual(JSON.parse(p.store.get('reactor-sim')), { id: 'pile' });
});
