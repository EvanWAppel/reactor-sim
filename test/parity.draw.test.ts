// @vitest-environment jsdom
// Holds the TS drawings (src/ui/drawings) to v1 plants.js: the same markup, and the same DOM
// after every draw() through each replay and each design fix. Goes away when G8 redraws the plants.
import { test, vi, beforeEach, afterEach } from 'vitest';
import assert from 'node:assert/strict';
import { loadSim } from './sim.js';
import { cases } from './parity';
import { Run } from '../src/sim/engine';
import { PLANT_IDS } from '../src/sim/index';
import { DRAWINGS, type Phase } from '../src/ui/drawings/index';

beforeEach(() => { vi.spyOn(performance, 'now').mockReturnValue(1234); });
afterEach(() => { vi.restoreAllMocks(); });

const mount = (svg: string) => {
  const host = document.createElement('div');
  host.innerHTML = `<svg viewBox="0 0 820 480">${svg}</svg>`;
  return { host, q: (id: string) => { const el = host.querySelector<SVGElement>('#' + id); if (!el) throw new Error(`no #${id}`); return el; } };
};

for (const id of PLANT_IDS) {
  test(`${id}: drawing markup is identical to v1`, () => {
    assert.equal(DRAWINGS[id].svg(), loadSim().PLANTS[id].svg());
  });

  // Normal runs hold steady, so they add little; SL-1's is kept because it opens at power.
  // (All five were checked once and match v1.)
  for (const c of cases(id).filter(c => c.kind !== 'normal' || id === 'sl1')) {
    test(`${id}: draw() leaves the same DOM as v1, ${c.label}`, () => {
      const v1 = loadSim(), a = mount(v1.PLANTS[id].svg()), b = mount(DRAWINGS[id].svg()), ph: Phase = {};
      const run = new Run(id, c.fixes); run.load(c.kind);
      const end = c.until ? Math.min(c.until, 600) : run.end;
      // About 80 draws per run: serializing the whole SVG is the slow part.
      const every = Math.max(1, Math.floor((end - run.s.t) / run.m.dt / 80));
      let n = 0, drawn = 0, styled = false;
      while (run.s.t < end) {
        run.tick();
        if (n++ % every) continue;
        drawn++;
        v1.PLANTS[id].draw(a.q, run.s, run.L, run.F, 0.016);
        DRAWINGS[id].draw(b.q, run.s, run.L, run.F, 0.016, ph);
        assert.equal(b.host.innerHTML, a.host.innerHTML, `${id}/${c.label}: DOM differs at t=${run.s.t}`);
        styled ||= /stroke-dashoffset|opacity: /.test(b.host.innerHTML);
      }
      assert.ok(drawn > 20, `drew ${drawn} times`);
      assert.ok(styled || id === 'sl1', 'inline styles reach the serialized DOM, so the comparison covers them');
    });
  }
}
