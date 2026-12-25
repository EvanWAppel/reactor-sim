// @vitest-environment jsdom
// Page smoke tests, ported from v1's stub-DOM tests: the real App, mounted and clicked.
import { test, afterEach } from 'vitest';
import assert from 'node:assert/strict';
import { cleanup, fireEvent } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { loadPage } from './app';
import { PLANTS, PLANT_IDS } from '../src/sim/index';

afterEach(() => cleanup());
type Page = ReturnType<typeof loadPage>;
const verdict = (p: Page) => p.byId('verdict').textContent;
const click = (el: HTMLElement | null) => { if (!el) throw new Error('nothing to click'); fireEvent.click(el); flushSync(); };
const pressed = (p: Page) => p.all('[data-m]').filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.m);
const current = (p: Page) => p.all('#tabs a').filter(a => a.getAttribute('aria-current') === 'page').map(a => a.dataset.k);

test('boots on Three Mile Island by default and keeps animating', () => {
  const p = loadPage();
  assert.equal(p.run.id, 'tmi');
  assert.equal(p.run.kind, 'normal');
  p.frames(60);
  assert.equal(verdict(p), 'Normal');
  assert.equal(p.byId('clock').textContent, 'Normal operation');
  assert.ok(p.$('#tabs a[href="#chernobyl"]'));
  assert.deepEqual(current(p), ['tmi'], 'only the open plant is the current tab');
  assert.ok(p.byId('draw').querySelector('svg #rvw')?.getAttribute('height'), 'the drawing is mounted and drawn');
});

test('act buttons disable once they no longer apply', () => {
  const p = loadPage();
  const scram = () => p.$('[data-a="scram"]') as HTMLButtonElement;
  p.frames(2);
  assert.equal(scram().disabled, false);
  click(scram());
  p.frames(2);
  assert.equal(scram().disabled, true, 'cannot trip a reactor that has already tripped');
});

test('opens the plant named in the URL hash, then the remembered one', () => {
  assert.equal(loadPage({ hash: '#sl-1' }).run.id, 'sl1');
  cleanup();
  assert.equal(loadPage({ stored: { id: 'pile' } }).run.id, 'pile');
});

test('switching tabs by hash rebuilds the page for that plant', () => {
  const p = loadPage();
  p.hashTo('#fukushima');
  assert.equal(p.run.id, 'bwr');
  assert.match(p.byId('ct').textContent!, /^Fukushima, 2011/);
  assert.deepEqual(current(p), ['bwr']);
  assert.ok(p.byId('draw').querySelector('#sea'), 'the Fukushima drawing replaced TMI');
  p.frames(30);
});

for (const id of PLANT_IDS) {
  const r = PLANTS[id].content;
  const kinds = ['normal', 'replay', 'key', ...r.tries.map((_, i) => i)] as const;
  test(`${id}: every mode paints and animates without throwing`, () => {
    const p = loadPage();
    p.sim.open(id); flushSync();
    for (const kind of kinds) {
      click(p.$(`[data-m="${kind}"]`));
      assert.equal(p.run.kind, kind);
      if (kind === 'key') click(p.byId('play'));  // take-over starts paused
      p.frames(120);
      assert.ok(verdict(p), `${id}/${kind} shows a verdict`);
      assert.ok(p.byId('say').textContent, `${id}/${kind} narrates`);
      assert.deepEqual(pressed(p), [String(kind)], `${id}/${kind}: only the current mode button is pressed`);
      const forced: string[] = typeof kind === 'number' ? r.tries[kind].fix ?? [] : [];
      for (const [f] of r.fixes) assert.equal((p.byId(`f-${f}`) as HTMLInputElement).checked, forced.includes(f), `${id}/${kind}: fix box ${f} matches the run`);
    }
  });

  test(`${id}: levers, buttons and design fixes all respond`, () => {
    const p = loadPage();
    p.sim.open(id); flushSync();
    const lever = r.levers.find(l => !l.toggle)!, toggle = r.levers.find(l => l.toggle);
    const range = p.byId(`i-${lever.k}`) as HTMLInputElement;
    fireEvent.input(range, { target: { value: String(lever.min) } }); flushSync();
    assert.equal(p.run.L[lever.k], lever.min);
    assert.equal(p.run.kind, 'free', 'touching a control leaves normal mode');
    fireEvent.change(range);
    if (toggle) {
      const was = p.run.L[toggle.k];
      click(p.byId(`i-${toggle.k}`));
      assert.equal(p.run.L[toggle.k], was ? 0 : 1);
    }
    for (const [a] of r.acts) click(p.$(`[data-a="${a}"]`));
    p.frames(60);
    const [fix] = r.fixes[0];
    click(p.byId(`f-${fix}`));
    assert.equal(p.run.F[fix], 1, 'fix applied to the restarted run');
    assert.equal((p.byId(`f-${fix}`) as HTMLInputElement).checked, true, 'fix box stays ticked after the restart');
    click(p.byId('speed'));
    assert.equal(p.byId('speed').textContent, 'Speed 3×');
    click(p.byId('blind'));
    p.frames(30);
    assert.equal(p.byId('veil').hidden, false, 'blind mode covers the drawing');
    assert.equal(p.byId('verdict').hidden, true, 'blind mode hides the verdict');
    assert.equal(p.byId('tv0').textContent, 'Hidden', 'blind mode hides the trends');
  });
}

test('a replay runs to its end and offers to run again', () => {
  const p = loadPage();
  p.sim.open('sl1', 'replay'); flushSync();
  for (let i = 0; i < 400 && !p.run.over; i++) p.frames(25);
  assert.ok(p.run.over, 'SL-1 replay reaches its end in real-time frames');
  assert.equal(verdict(p), 'Reactor destroyed');
  assert.equal(p.byId('play').textContent, 'Run again');
});

test('the event log shows clock times, newest first, and a quiet log says so', () => {
  const p = loadPage();
  assert.match(p.byId('log').textContent!, /Nothing has happened yet/);
  p.sim.open('sl1', 'replay'); flushSync();
  for (let i = 0; i < 400 && !p.run.over; i++) p.frames(25);
  const rows = p.all('#log li');
  assert.ok(rows.length > 1);
  assert.equal(rows.length, p.run.logs.length);
  assert.equal(rows[0].querySelector('b')?.textContent, p.run.clock(p.run.logs[0].t));
  assert.ok(rows[0].textContent!.endsWith(p.run.logs[0].text));
});

test('a fix that a "Try this" forces stays ticked when unticked, as the run still uses it', () => {
  const p = loadPage();
  p.sim.open('sl1'); flushSync();
  const i = PLANTS.sl1.content.tries.findIndex(t => t.fix?.includes('share'));
  click(p.$(`[data-m="${i}"]`));
  const box = p.byId('f-share') as HTMLInputElement;
  assert.equal(box.checked, true);
  click(box);
  assert.equal(p.run.F.share, 1, 'the try puts the fix back');
  assert.equal(box.checked, true, 'the box shows what the run uses');
});

test('a slider stays under the pointer while dragged, then shows the value the model forced', () => {
  const p = loadPage();
  click(p.$('[data-a="scram"]'));
  p.frames(5);
  const rods = p.byId('i-rods') as HTMLInputElement;
  fireEvent.input(rods, { target: { value: '60' } }); flushSync();
  p.frames(30);
  assert.equal(p.run.L.rods, 0, 'a tripped reactor drives its rods in');
  assert.equal(rods.value, '60', 'the thumb does not jump mid-drag');
  fireEvent.change(rods); p.frames(2);
  assert.equal(rods.value, '0');
});

test('remembers the open plant for next visit', () => {
  const p = loadPage();
  p.hashTo('#windscale');
  assert.deepEqual(JSON.parse(localStorage.getItem('reactor-sim')!), { id: 'pile' });
});

test('the page-wide tables list every plant, principle and source', () => {
  const p = loadPage();
  assert.equal(p.all('#pat thead th').length, PLANT_IDS.length + 1);
  assert.equal(p.all('#prin h3').length, 6);
  assert.equal(p.all('#src a').length, 10);
});
