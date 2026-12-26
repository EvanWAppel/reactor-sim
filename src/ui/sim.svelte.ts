// Page state and input handling, ported from v1 app.js. The Run is mutated in place every frame,
// so components read it through `v`, a counter that paint() bumps, rather than deep reactivity.
import { Run, type RunKind } from '../sim/engine';
import { PLANTS, PLANT_IDS, type PlantId } from '../sim/index';
import type { Fixes, LogKind } from '../sim/types';
import type { Phase } from './drawings/index';

export const SPEEDS = [1, 3, 0.4];
const SPEED_LABELS = ['1', '3', '0.4'];
const KEY = 'reactor-sim';
export interface LogRow { time: string | null; text: string; kind: LogKind | '' }

// Remembering the tab is optional, so blocked storage is not an error.
const store = {
  get(): { id?: string } { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } },
  set(v: { id: PlantId }) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage blocked */ } },
};
const isPlant = (k: unknown): k is PlantId => PLANT_IDS.includes(k as PlantId);
export const byHash = (hash: string) => PLANT_IDS.find(k => PLANTS[k].content.slug === hash.slice(1));

export class Sim {
  id = $state<PlantId>('tmi');
  run = $state.raw(new Run('tmi', {}));
  /** The mode last started; the pressed mode button. Stays put when touching a control turns the run 'free'. */
  started = $state<RunKind>('normal');
  paused = $state(false);
  sp = $state(0);
  blind = $state(false);
  /** Bumped by every paint; read it to re-render from the mutated run. */
  v = $state(0);
  /** Real seconds since the last paint, for the drawing's animation. */
  dt = 0;
  phase: Phase = {};
  fixes: Fixes = {};
  logRows = $state.raw<LogRow[]>([]);
  private logN = -1;

  get speedLabel() { return `Speed ${SPEED_LABELS[this.sp]}×`; }
  get playLabel() { void this.v; return this.run.over ? 'Run again' : this.paused ? 'Play' : 'Pause'; }

  get verdict() { void this.v; const run = this.run; return run.m.verdict(run.s, run.L); }

  /** The narration under the drawing. */
  get say() {
    const run = this.run, v = this.verdict, blind = this.blind;
    if (run.over) return `${run.took || run.kind !== 'replay' ? 'End of this run. ' : 'End of the replay. '}${blind ? '' : v[1] + '. '}${v[2]}`;
    if (blind && (run.took || !run.say)) return 'You have the controls. Work from the gauges.';
    if (run.took === 'key') return v[2];
    if (run.took) return 'You have the controls. The run no longer follows history. ' + v[2];
    return run.say || v[2] + (run.kind === 'normal' ? ' Move a control to see what it does, or start the replay to see how it failed.' : '');
  }

  /** Whether an action button no longer applies: the plant is gone, or the action has already happened. */
  actDisabled(a: string) {
    void this.v; const run = this.run, s = run.s as unknown as Record<string, number>;
    return !!(((run.id === 'rbmk' || run.id === 'sl1') && s.gone) || (a === 'scram' && (s.trip || s.scram)) || (a === 'test' && (s.test || s.scram))
      || (a === 'quake' && !s.grid) || (a === 'wave' && s.seaW) || (a === 'loseFeed' && s.stuck));
  }

  boot(hash: string) {
    const saved = store.get().id;
    this.open(byHash(hash) || (isPlant(saved) ? saved : 'tmi'));
  }

  open(id: PlantId, kind: RunKind = 'normal') {
    this.id = id; this.fixes = {}; this.phase = {};
    this.run = new Run(id, this.fixes); this.start(kind);
  }

  start(kind: RunKind) {
    const run = this.run;
    run.fixes = this.fixes; run.load(kind); this.logN = -1; this.started = kind; this.setPause(kind === 'key');
    this.paint(0);
    store.set({ id: this.id });
  }

  setPause(p: boolean) { this.paused = p; }
  private resume() { const run = this.run; if (run.over) { run.over = false; run.end = Infinity; } this.setPause(false); }
  private leaveNormal() { if (this.run.kind === 'normal') this.run.kind = 'free'; this.run.touch(); }

  paint(dt: number) {
    const run = this.run;
    const seen = this.blind ? run.logs.filter(e => e.kind === 'auto' || e.kind === 'human') : run.logs;
    // Rebuilt only when the count changes, as v1 did, so a row's time format stays as first shown.
    if (seen.length !== this.logN) {
      this.logN = seen.length;
      this.logRows = seen.length ? seen.map(e => ({ time: run.clock(e.t), text: e.text, kind: e.kind }))
        : [{ time: null, text: 'Nothing has happened yet. A quiet log is what normal looks like.', kind: '' }];
    }
    this.dt = dt; this.v++;
  }

  /** One animation frame: advance the run in real time unless paused or the tab is hidden. */
  frame(dt: number, hidden: boolean) {
    if (this.paused || hidden) return;
    this.run.advance(dt, SPEEDS[this.sp]); this.paint(dt);
    if (this.run.over) this.setPause(true);
  }

  /** A mode button: normal, replay, take-over, or a numbered "Try this". */
  mode(kind: RunKind) { this.start(kind); }

  act(a: string) {
    const run = this.run; this.leaveNormal();
    run.m.acts[a](run.s, run.L, (t, k) => run.log(t, k), run.F); this.resume();
  }

  toggle(k: string) {
    const run = this.run; this.leaveNormal();
    run.L[k] = run.L[k] ? 0 : 1; if (run.kind !== 'key') this.resume(); this.paint(0);
  }

  lever(k: string, value: number) {
    const run = this.run; this.leaveNormal();
    run.L[k] = value; if (run.id === 'rbmk' && k === 'rods') run.L.auto = 0; if (run.over) this.resume(); this.paint(0);
  }

  fix(k: string, on: boolean) {
    this.fixes[k] = on ? 1 : 0;
    this.start(this.run.kind === 'free' ? 'normal' : this.run.kind);
  }

  play() {
    const run = this.run;
    if (run.over) this.start(run.kind === 'free' ? 'normal' : run.kind); else this.setPause(!this.paused);
  }

  speed() { this.sp = (this.sp + 1) % SPEEDS.length; }
  setBlind(on: boolean) { this.blind = on; this.paint(0); }
}
