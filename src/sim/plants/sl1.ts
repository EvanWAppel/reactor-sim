// SL-1, a small Army boiling water reactor in Idaho (1961).
// Ported verbatim from v1 models.js and content.js; the parity test holds it to v1.
import { kinetics, slew } from '../physics';
import { num, signed } from '../format';
import type { Act, Content, Fixes, Levers, Log, Model, Plant, ScriptStep } from '../types';

export interface Sl1State {
  t: number; n: number; C: number; z: number; E: number; Etot: number; gone: number; slow: number;
  rho: number; peak: number; jump: number; vj: number;
  tg?: number; fb?: number; ext?: number; normal?: number;
  w0?: number; w1?: number; w2?: number;
}

type Sl1Acts = {
  scram: Act<Sl1State>;
  yank: Act<Sl1State>;
};

/* ---------- Small boiling reactor: SL-1 ---------- */
export const model: Model<Sl1State> & { acts: Sl1Acts; worth(z: number, L: Levers, F: Fixes): number } = {
  dt: 0.002, start: 21 * 3600 + 60,
  rate: s => s.slow ? 0.012 : s.gone ? 0.25 : 1.6,
  levers: { rod: 0, speed: 1, boron: 100, bank: 0 },
  init: () => ({ t: 0, n: 1e-9, C: 1e-9 / 0.0043 / 0.077 * 0.5, z: 0, E: 0, Etot: 0, gone: 0, slow: 0, rho: -10, peak: 0, jump: 0, vj: 0 }),
  acts: {
    scram(s: Sl1State, L: Levers, log: Log) { L.rod = 0; L.speed = 60; log('Rod dropped.', 'human'); },
    yank(s: Sl1State, L: Levers, log: Log) { L.speed = 90; L.rod = 20; log('The rod is lifted by hand, about 20 inches in a fraction of a second.', 'human'); },
  },
  // Reactivity in dollars. The centre rod alone could take the original core critical at about 17 inches.
  worth(z, L, F) {
    const f = (x: number) => x / 30 - Math.sin(2 * Math.PI * x / 30) / (2 * Math.PI);
    const k = F.share ? 0.22 : 1;
    return 17.6 * k * (f(z) - f(16.7)) - (F.share ? 6 : 0) + (100 - L.boron) * 0.05;
  },
  step(s, L, dt, log, F) {
    if (s.gone) {
      if (s.t - s.tg! > 0.03) { s.vj -= 9.8 * dt; s.jump = Math.max(0, s.jump + s.vj * dt); if (s.jump === 0) s.vj = 0; }
      s.n = Math.max(s.n * (1 - dt * 40), 1e-3); s.slow = s.t - s.tg! < 0.03 ? 1 : 0; s.t += dt; return;
    }
    if (F.stop && L.rod > 5 ) { L.rod = 5; if (!s.w0) { s.w0 = 1; log('Design fix: a mechanical stop catches the rod at 5 inches.', 'good'); } }
    s.z = slew(s.z, L.rod, L.speed * dt);
    const ext = model.worth(s.z, L, F);
    // Power is in MW. Heat feeds back as warmer water and steam, which shuts the reaction down.
    const sub = ext > 0.6 || s.slow ? 40 : 4, d = dt / sub;
    for (let i = 0; i < sub; i++) {
      s.fb = -0.0366 * s.E; s.rho = ext + s.fb;
      kinetics(s, Math.min(s.rho, 6), d, 0.0043, 0.077, 1e-8);
      s.E += (s.n - s.E / 5) * d; s.Etot += s.n * d; s.peak = Math.max(s.peak, s.n);
    }
    s.ext = ext;
    s.slow = s.rho > 1.0 && s.n > 1e-2 ? 1 : 0;
    if (s.rho > 0 && !s.w1) { s.w1 = 1; log(`Critical at ${s.z.toFixed(1)} inches. The chain reaction sustains itself.`, 'auto'); }
    if (s.rho > 1 && !s.w2) { s.w2 = 1; log(`Prompt critical at ${s.z.toFixed(1)} inches. Power now multiplies every few thousandths of a second.`, 'bad'); }
    if (s.E > 45) { s.gone = 1; s.tg = s.t; s.vj = 7.4; s.slow = 1; L.speed = 0.5;
      for (let i = 0; i < 4000 && s.n > 50; i++) { s.rho = ext - 0.0366 * s.E; kinetics(s, s.rho, 5e-6, 0.0043); s.E += s.n * 5e-6; s.peak = Math.max(s.peak, s.n); }
      log(`Power peaks near ${(s.peak / 1000).toFixed(s.peak > 9e3 ? 0 : 1)} GW. Fuel vaporizes, and a slug of water slams the lid. ${s.E > 90 ? 'The whole vessel jumps about nine feet.' : 'The vessel is wrecked.'}`, 'bad'); s.vj = 7.4 * Math.sqrt(s.E / 131); }
    s.t += dt;
  },
  verdict(s) {
    if (s.gone) return [4, 'Reactor destroyed', `${Math.round(s.E)} megajoules in a few thousandths of a second. In 1961 all three men in the crew died.`];
    if (s.n > 6) return [2, 'Overpower', 'Above the 3 MW design power. Steam bubbles are holding it back.'];
    if (s.n > 0.05) return [0, 'Making power', 'Warmer water and steam bubbles balance the rod. This is self-regulation.'];
    if (s.rho > 0) return [1, 'Critical', 'Power is climbing by itself from almost nothing.'];
    return [0, 'Shut down', 'The rod is absorbing enough neutrons to prevent a chain reaction.'];
  },
};

const act = (n: keyof Sl1Acts): Act<Sl1State> => (s, L, log, F) => model.acts[n](s, L, log, F);

function fmtW(mw: number) { const w = mw * 1e6; for (const [k, u] of [[1e9, 'GW'], [1e6, 'MW'], [1e3, 'kW'], [1, 'W'], [1e-3, 'mW']] as [number, string][]) if (w >= k) return num(w / k, w / k < 10 ? 1 : 0) + ' ' + u; return 'Almost nothing'; }

const slScript: ScriptStep<Sl1State>[] = [
  { t: 0.5, say: 'SL-1, a small Army reactor in Idaho, on the evening of 3 January 1961. It has been shut down for the holidays. Three men are reconnecting the control rod drives by hand.' },
  { t: 12, over: { rod: 4 }, sec: 3, say: 'The job needs the centre rod lifted about 4 inches. The reactor stays firmly off at that height.' },
  { t: 26, do: act('yank'), say: 'At 9:01 p.m. the rod comes up about 20 inches. Why is not known. Rods in this reactor had been sticking for weeks.' },
];
export const content: Content<Sl1State> = {
  tab: 'SL-1', kind: 'Small boiling water reactor', year: '1961', place: 'Idaho, USA', slug: 'sl-1', end: 27.8,
  title: 'One rod, lifted by hand',
  replay: 'Replay 3 January 1961', script: slScript,
  key: { t: 16, label: 'Take over the rod', ask: 'Your turn. The rod is raised 4 inches for the job. Lift it slowly and find where the chain reaction starts. Then try the same height quickly.' },
  normal: { rod: 17.25 },
  levers: [
    { k: 'rod', label: 'Centre rod height', min: 0, max: 24, step: 0.05, unit: ' in', hint: 'The job needs 4 inches. It became critical near 17' },
    { k: 'speed', label: 'Lifting speed', min: 0.5, max: 90, step: 0.5, unit: ' in/s', hint: 'A motor drive is slow. An arm is not' },
    { k: 'boron', label: 'Boron strips remaining', min: 80, max: 100, unit: '%', hint: 'They absorb neutrons. In SL-1 they were flaking off' },
  ],
  acts: [['yank', 'Pull the rod 20 inches'], ['scram', 'Drop the rod']],
  fixes: [
    ['share', 'No single rod is enough', 'The one stuck rod rule: the reactor stays off with any one rod fully out'],
    ['stop', 'A mechanical stop at 5 inches', 'The rod cannot be lifted further by hand'],
  ],
  gauges: s => [
    ['Rod height', s.normal ? `${num(s.z, 1)} in` : 'Judged by hand and eye', `${num(s.z, 1)} in`, !s.normal && s.z > 5],
    ['Power', s.n > 1e-3 ? fmtW(s.n) : 'Too low to notice', fmtW(s.n), false],
    ['Distance to critical', 'Not shown', s.rho < 0 ? `${signed(s.rho)} dollars` : s.rho > 1 ? 'Far beyond' : 'Critical', s.rho > 0 && s.n < 1e-3],
    ['Heat in the core', 'Not shown', `${num(s.E, 1)} MJ`, s.E > 30],
  ],
  trends: [
    { label: 'Rod height', f: s => s.z, min: 0, max: 24, fmt: v => num(v, 1) + ' in', mark: 16.7, markLabel: 'critical' },
    { label: 'Power, each step is 10 times', f: s => Math.max(s.n * 1e6, 1e-5), min: 1e-5, max: 1e11, log: 1, fmt: v => fmtW(v / 1e6), mark: 3e6, markLabel: 'design power' },
    { label: 'Heat in the core', f: s => s.E, min: 0, max: 140, fmt: v => num(v) + ' MJ' },
  ],
  balance: { title: 'What pushes power up or down', rows: s => ([['Rod', s.ext || -10], ['Heat and steam', s.fb || 0], ['Total', s.rho]] as [string, number][]).map(([a, v]) => [a, Math.max(-1, Math.min(1, v / 5)), signed(v)]),
    note: 'In dollars, the unit reactor physicists use. Zero is steady. One dollar is prompt critical, where power multiplies in thousandths of a second.' },
  tries: [
    { label: 'Lift it to 17.2 inches, slowly', say: 'The reactor goes critical and power climbs for a minute or so. Then heat and steam bubbles hold it near its design power. This is how it was meant to run.', script: [{ t: 1, do: (s, L) => { L.speed = 1; L.rod = 17.2; } }], prime: 0.02, end: 130 },
    { label: 'Lift it to 20 inches at motor speed', say: 'The same height, reached slowly. The reactor is still wrecked, but the burst is a fraction of the size.', script: [{ t: 1, do: (s, L) => { L.speed = 2; L.rod = 20; } }], end: 14 },
    { label: 'Pull it with the shared-rod design', say: 'With the work spread over several rods, the same mistake does nothing.', fix: ['share'], script: [{ t: 2, do: act('yank') }], end: 6 },
  ],
  path: ['Rods rise to start the reaction', 'Fuel boils water around it', 'Steam drives a small turbine', 'Waste heat warms the base', 'Water flows back by itself'],
  works: [
    ['Built to be simple', 'It was meant to be flown to Arctic radar stations and run by a tiny crew. It made about 3 MW of heat, for 200 kW of electricity and some heating.'],
    ['It steadies itself, within limits', 'Heat and bubbles reduce the reaction, so a small excess settles down. A large excess outruns that feedback, because the heat has to be made before it can help.'],
    ['Prompt critical is a cliff', 'Most chain reactions wait on a few slow, delayed neutrons, which gives people and machines time to act. Past one dollar the reaction no longer waits for them.'],
  ],
  chain: [
    ['1950s', 'design', 'One centre rod holds enough reactivity to start the reactor by itself.'],
    ['From 1959', 'design', 'Boron strips warp and flake away, which eats into the safety margin.'],
    ['Late 1960', 'org', 'Rods stick more and more often: 13% of movements in the final weeks. The reactor is kept in service.'],
    ['Maintenance', 'design', 'Reassembly needs people to lift that rod by hand, with no stop to limit it.'],
    ['Maintenance', 'org', 'The written procedure does not say what happens if the rod goes too far.'],
    ['21:01', 'people', 'The rod is pulled about 20 inches. The burst reaches about 20 GW in 4 milliseconds.'],
  ],
  cost: 'John Byrnes, Richard Legg and Richard McKinley were killed. It is still the only fatal reactor accident in the United States.',
  lesson: 'If one slip can be fatal, the design has already failed.',
  lessonText: 'People have argued for decades about why the rod was pulled. For a designer the answer hardly matters. A hand should never have been able to do it. The rule that followed says a reactor must stay shut down even with its most powerful rod stuck fully out.',
};

const plant: Plant<Sl1State> = { model, content };
export default plant;
