// Chernobyl Unit 4, an RBMK graphite-moderated boiling water reactor (1986).
// Ported verbatim from v1 models.js and content.js; the parity test holds it to v1.
import { clamp, decay, kinetics, slew } from '../physics';
import { num, pct, signed } from '../format';
import type { Act, BalanceRow, Content, Fixes, Levers, Log, Model, Plant, ScriptStep } from '../types';

/** Reactivity contributions in dollars. */
export interface RbmkParts { rods: number; xenon: number; steam: number; heat: number; tip: number }

export interface RbmkState {
  t: number; n: number; C: number; I: number; X: number; v: number; f: number; flow: number; sp: number;
  scram: number; x: number; test: number; tt: number; gone: number; peak: number;
  r: Partial<RbmkParts>; orm0: number; first: number;
  ts?: number; f0?: number; rho?: number; tg?: number;
  w1?: number; w2?: number; w3?: number;
}

type RbmkActs = {
  scram(s: RbmkState, L: Levers, log: Log, F: Fixes, why?: string): void;
  test: Act<RbmkState>;
};

/* ---------- RBMK: Chernobyl 4 ---------- */
// Reactivity in dollars. Rods are counted as "equivalent rods", as the plant did.
export const model: Model<RbmkState> & { acts: RbmkActs; parts(s: RbmkState, L: Levers, F: Fixes): RbmkParts } = {
  dt: 0.05, start: 23 * 3600 + 10 * 60,
  rate: s => s.gone ? 1 : s.scram ? 0.8 : s.test ? 3 : 170,
  levers: { target: 1600, pumps: 80, rods: 38, auto: 1 },
  init: () => ({ t: 0, n: 0.5, C: 0.5 / 0.1 / 0.077, I: 0.5, X: 0.84, v: 0.697, f: 0.5, flow: 0.8, sp: 1600, scram: 0, x: 0, test: 0, tt: 0, gone: 0,
    peak: 0, r: {}, orm0: 38, first: 1 }),
  acts: {
    scram(s, L, log, F, why = 'AZ-5 pressed. Every control rod starts down into the core.') {
      if (s.scram || s.gone) return; s.scram = 1; s.ts = s.t; s.orm0 = L.rods; log(why, 'human'); },
    test(s, L, log) { if (s.test || s.gone) return; s.test = 1; s.tt = s.t; s.f0 = s.flow; log('Turbine test starts. Steam is shut off and the pumps running from the turbine slow down.', 'human'); },
  },
  parts(s, L, F) {
    const vk = F.lowvoid ? 1.0 : 5.0;
    const r = { rods: 0.1 * (30 - L.rods), xenon: 7 * (1 - s.X), steam: vk * (s.v - 0.783), heat: 1.6 * (1 - s.f), tip: 0 };
    if (s.scram) {
      const out = clamp((25 - s.orm0) / 14);
      if (!F.tips) r.tip = 1.15 * out * Math.sin(Math.PI * clamp(s.x / 0.5)) ** 2;
      r.rods -= 19 * clamp((s.x - (F.tips ? 0 : 0.14)) / 0.86) ** 1.7;
    }
    return r;
  },
  step(s, L, dt, log, F) {
    if (s.gone) { s.n = Math.max(s.n * (1 - dt), decay(s.t - s.tg!) ); s.t += dt; return; }
    // Boiling: steam share depends on power divided by flow, less how cool the inlet water is.
    let flow = L.pumps / 100;
    if (s.test) flow *= 1 - 0.27 * (1 - Math.exp(-(s.t - s.tt) / 22));
    s.flow += (flow - s.flow) * clamp(dt / 2);
    const X = Math.max(0, s.n / Math.max(s.flow, 0.03) - 0.05);
    s.v += (X / (X + 0.25) - s.v) * clamp(dt / 2);
    s.f += (s.n - s.f) * dt / 9;
    const lx = 2.1e-5, li = 2.93e-5, R = 3.5;
    s.I += li * (s.n - s.I) * dt;
    s.X += lx * ((1 + R) * (0.95 * s.I + 0.05 * s.n) - (1 + R * s.n) * s.X) * dt;
    if (s.first) { s.first = 0; const q = model.parts(s, L, F); L.rods = clamp(L.rods + 10 * (q.rods + q.xenon + q.steam + q.heat), 0, 90); }
    const r = model.parts(s, L, F);
    s.r = r;
    const rho = r.rods + r.xenon + r.steam + r.heat + r.tip;
    s.rho = rho;
    if (!s.scram && L.auto) {
      s.sp = slew(s.sp, L.target, 2 * dt);
      const want = clamp(1.2 * (s.sp / 3200 - s.n) / Math.max(s.sp / 3200, 0.01), -0.25, 0.12);
      L.rods = clamp(L.rods + clamp(10 * (rho - want) * dt * 0.8, -1.2 * dt, 0.16 * dt + (s.test ? 0 : 1.2 * dt)), 0, 90);
    } else s.sp = s.n * 3200;
    if (F.interlock && !s.scram && L.rods < 26) model.acts.scram(s, L, log, F, 'Design fix: too few rods are left in the core, so the reactor shuts itself down early.');
    if (s.scram) { s.x = clamp(s.x + dt / (F.tips ? 12 : 18)); L.target = 0; }
    const sub = Math.abs(rho) > 0.4 || s.scram ? 10 : 1;
    for (let i = 0; i < sub; i++) kinetics(s, Math.min(rho, 2.2), dt / sub, 0.1);
    s.peak = Math.max(s.peak, s.n);
    if (L.rods < 15 && !s.w1 && !s.scram) { s.w1 = 1; log('Fewer than 15 rods remain in the core, below the permitted minimum. The control room is not alerted.', 'bad'); }
    if (s.n * 3200 < 60 && !s.w2 && !s.scram) { s.w2 = 1; log('Power has almost collapsed. Xenon, which absorbs neutrons, keeps building up.', 'bad'); }
    if (s.scram && r.tip > 0.25 && !s.w3) { s.w3 = 1; log('The graphite tips push water out of the bottom of the core. For a few seconds the shutdown adds power.', 'bad'); }
    if (s.f > 2.6 || s.n > 25) {
      s.gone = 1; s.tg = s.t; s.peak = Math.max(s.peak, 100); log('Power surges to about 100 times normal. Fuel shatters, steam pressure lifts the lid, and the core is open to the sky.', 'bad'); }
    s.t += dt;
  },
  verdict(s, L) {
    if (s.gone) return [4, 'Reactor destroyed', 'The core exploded and burned. There was no full containment building around it.'];
    if (s.scram && s.x >= 1) return [0, 'Shut down', 'Rods are fully in and the chain reaction has stopped.'];
    if (s.n > 1.3) return [3, 'Power surge', 'Steam is making power, and power is making steam.'];
    if (s.scram) return [1, 'Rods moving', 'Shutdown rods are on their way in.'];
    if (L.rods < 15) return [2, 'Unstable', 'Too few rods left to stop a surge quickly.'];
    if (s.n < 0.22) return [1, 'Low power', 'In this range more steam means more power. The design is unstable here.'];
    return [0, 'Normal', 'The regulator is trimming rods to hold power steady.'];
  },
};

const act = (n: keyof RbmkActs): Act<RbmkState> => (s, L, log, F) => model.acts[n](s, L, log, F);

/** Whether pressing AZ-5 right now would add power for a few seconds (v1 read the fixes from the F_ global). */
export const tipRisk = (s: RbmkState, L: Levers, F: Fixes) => !s.scram && !F.tips && L.rods < 22 && !F.lowvoid;

const cheScript: ScriptStep<RbmkState>[] = [
  { t: 2, say: 'It is the night of 25 April 1986. Chernobyl Unit 4 is at half power for a turbine test. The grid controller has just let the delayed shutdown resume, and a night shift is about to inherit the test.' },
  { t: 90, do: (s, L) => { L.target = 700; }, say: 'Power comes down toward 700 megawatts, the level planned for the test. Xenon, a fission product that absorbs neutrons, starts to build up because less of it is being burned away.' },
  { t: 4680, do: (s, L) => { L.target = 30; }, say: 'During a change of control mode power falls to 30 megawatts. Whether that was operator error or a faulty regulator is still disputed.' },
  { t: 5350, do: (s, L) => { L.target = 200; }, say: 'The crew decides to go on. To fight the xenon they pull out nearly all the control rods. Power crawls back to 200 megawatts, far below plan and in the range where this reactor is unstable.' },
  { t: 6780, over: { pumps: 115 }, sec: 240, say: 'Two more coolant pumps start, for the test. Extra water means less steam. In this reactor less steam means less power, so more rods come out to compensate.' },
  { t: 7600, say: 'Fewer than 15 rods are left in the core. The rules set 15 as the minimum, but the control room has no live display of it and nobody was told why it matters.' },
  { t: 7984, do: act('test'), say: '01:23:04. The test begins. Pumps powered by the coasting turbine slow down. Water flow drops and steam begins to form.' },
  { t: 8020, do: act('scram'), say: '01:23:40. The shutdown button is pressed. Every rod drives in, each with a graphite tip that goes first.' },
];
export const content: Content<RbmkState> = {
  tab: 'Chernobyl', kind: 'RBMK graphite reactor', year: '1986', place: 'Soviet Ukraine', slug: 'chernobyl', end: 8060,
  title: 'The shutdown button that added power',
  replay: 'Replay 26 April 1986', script: cheScript,
  key: { t: 7980, label: 'Take over at 01:23', ask: 'Your turn. Power is steady at 200 megawatts and almost every rod is out. You can start the test, press AZ-5, push rods back in with the slider, or walk away from the test and wait. Try to shut down without a surge.' },
  levers: [
    { k: 'target', label: 'Power the regulator aims for', min: 0, max: 3200, step: 10, unit: ' MW', hint: 'The regulator moves rods to reach it' },
    { k: 'rods', label: 'Rods left in the core', min: 0, max: 90, unit: '', hint: 'Moving this yourself switches the regulator off' },
    { k: 'pumps', label: 'Coolant pumps', min: 20, max: 120, unit: '%', hint: 'Less flow means more steam in the channels' },
    { k: 'auto', label: 'Automatic power regulator', on: 'On', off: 'Off', toggle: 1 },
  ],
  acts: [['test', 'Start the turbine test'], ['scram', 'Press AZ-5']],
  fixes: [
    ['tips', 'Redesigned control rods', 'No water below the tips, and 12 seconds to insert instead of 18'],
    ['lowvoid', 'Less reactivity from steam', 'Higher enrichment and extra absorbers in the core'],
    ['interlock', 'Early automatic shutdown', 'Trips before too few rods are left. Our simplification of the stricter rod limits'],
  ],
  gauges: (s, L, F) => [
    ['Power', `${num(s.n * 3200)} MW`, `${num(s.n * 3200)} MW`, false],
    ['Rods left in the core', 'Not on the panel', `${num(L.rods)}, minimum 15`, L.rods < 15],
    ['Xenon', 'Not shown', `${pct(s.X)} of full-power level`, s.X > 0.93 && s.n < 0.2],
    ['Steam in the channels', 'Not shown', pct(s.v), s.n < 0.15 && s.v > 0.05],
    ['Effect of pressing AZ-5', 'Assumed to be safe', tipRisk(s, L, F) ? 'Adds power for seconds' : 'Cuts power at once', tipRisk(s, L, F)],
  ],
  trends: [
    { label: 'Power, each step is 10 times', f: s => Math.max(s.n * 3200, 1), min: 1, max: 1e6, log: 1, fmt: v => num(v) + ' MW', mark: 3200, markLabel: 'full power' },
    { label: 'Rods left in the core', f: (s, L) => L.rods, min: 0, max: 60, fmt: v => num(v), mark: 15, markLabel: 'minimum' },
    { label: 'Xenon', f: s => s.X * 100, min: 60, max: 130, fmt: v => num(v) + '%' },
  ],
  balance: { title: 'What pushes power up or down', rows: s => ([['Rods', s.r.rods], ['Xenon', s.r.xenon], ['Steam', s.r.steam], ['Fuel temperature', s.r.heat], ['Graphite tips', s.r.tip], ['Total', s.rho]] as [string, number | undefined][]).map(([a, v]): BalanceRow => [a, Math.max(-1, Math.min(1, (v || 0) / 6)), signed(v || 0)]),
    note: 'Measured against the reactor at steady full power. The total sits at zero when power is steady. Above +1 the chain reaction runs away faster than any machine can respond.' },
  tries: [
    { label: 'Press AZ-5 at normal power', say: 'With plenty of rods already part-way in, the tips do not matter and the shutdown works. The flaw stays hidden in ordinary use.', script: [{ t: 300, do: act('scram') }] },
    { label: 'Run the test at 700 MW, as planned', say: 'At the planned power more rods stay in the core. The same test and the same button end quietly.', script: [cheScript[1], { t: 2400, over: { pumps: 95 }, sec: 200 }, { t: 3000, do: act('test'), say: 'The test starts at the planned power.' }, { t: 3036, do: act('scram'), say: 'AZ-5 is pressed, as the plan required.' }] },
    { label: 'Put rods back before shutting down', say: 'From the last calm minute, power is brought down by feeding rods in gradually instead of all together.', script: [...cheScript.slice(1, 5), { t: 7900, do: (s, L) => { L.auto = 0; }, over: { rods: 34 }, sec: 160, say: 'Rods go in a few at a time. Power fades, and the core gets its brakes back.' }, { t: 8110, do: act('scram'), say: 'AZ-5 is now safe to press.' }], end: 8140 },
  ],
  path: ['Fuel sits in 1,600 or so separate tubes', 'Water boils inside each tube', 'Drums separate the steam', 'Turbine makes electricity', 'Pumps return the water'],
  works: [
    ['Graphite does the slowing', 'A huge block of graphite slows the neutrons. The water only cools, and it also absorbs some neutrons. Fuel can be swapped while the reactor runs.'],
    ['Steam works the wrong way', 'When water turns to steam it stops absorbing neutrons but the graphite keeps slowing them, so power rises. At high power the hot fuel cancels this out. At low power it does not.'],
    ['Rods are both throttle and brake', 'Rods part-way into the core can stop a surge quickly. Rods that are fully out need many seconds to do anything useful, so a minimum number must always stay in.'],
  ],
  chain: [
    ['1983', 'org', 'Tests at the Ignalina plant show that rods entering from fully out can add power. The finding circulates, but no limits are imposed.'],
    ['25 April', 'org', 'The grid asks for a delay, so a crew that had not prepared for the test inherits it.'],
    ['00:28', 'people', 'Power falls to about 30 MW. The crew raises it instead of stopping the test.'],
    ['01:00', 'people', 'Rods come out past the permitted limit, without a live display to show it.'],
    ['01:23:04', 'design', 'Pumps slow, water boils, and steam adds power.'],
    ['01:23:40', 'design', 'The emergency shutdown itself adds power at the bottom of the core. The reactor explodes within seconds.'],
  ],
  cost: 'Two workers died that night and 28 more died of radiation sickness within months. Towns were evacuated and fallout crossed Europe. Estimates of later cancer deaths vary widely.',
  lesson: 'The emergency stop must be safe in every state, above all the worst one.',
  lessonText: 'The first Soviet account blamed the operators. The 1992 IAEA review, INSAG-7, moved much of the weight to the design and to a system that knew about the flaw and did not tell the people running it. If a hazard is known, the people exposed to it need to know too.',
};

const plant: Plant<RbmkState> = { model, content };
export default plant;
