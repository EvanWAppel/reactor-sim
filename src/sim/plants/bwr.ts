// Fukushima Daiichi Unit 1, a boiling water reactor (2011).
// Ported verbatim from v1 models.js and content.js; the parity test holds it to v1.
import { clamp, decay } from '../physics';
import { deg, H, num, pct } from '../format';
import type { Act, Content, Fixes, Levers, Log, Model, Plant, ScriptStep } from '../types';

export interface BwrState {
  t: number; n: number; L: number; p: number; pc: number; Tf: number; melt: number; h2: number; bh2: number; rad: number;
  trip: number; tT: number; grid: number; edg: number; dc: number; icw: number; flood: number; sea: number;
  boom: number; black: number; seaW: number; rpv: number; made: number; gone: number;
  shake?: number; tw?: number; tb?: number; inj?: number;
  w1?: number; w2?: number; w3?: number; w4?: number;
}

type BwrActs = {
  scram(s: BwrState, L: Levers, log: Log, F: Fixes, why?: string): void;
  quake: Act<BwrState>;
  wave: Act<BwrState>;
};

/* ---------- Boiling water reactor: Fukushima Daiichi 1 ---------- */
export const model: Model<BwrState> & { acts: BwrActs } = {
  dt: 5, start: 14 * 3600 + 30 * 60,
  rate: s => s.black ? 1000 : 260,
  levers: { rods: 100, recirc: 100, ic: 0, relief: 0, inject: 0, vent: 0, wave: 14, wall: 5.7 },
  init: () => ({ t: 0, n: 1, L: 1, p: 70, pc: 1, Tf: 1100, melt: 0, h2: 0, bh2: 0, rad: 0, trip: 0, tT: 0, grid: 1, edg: 1, dc: 1, icw: 1, flood: 0, sea: 0,
    boom: 0, black: 0, seaW: 0, rpv: 1, made: 1, gone: 1 }),
  acts: {
    scram(s, L, log, F, why = 'Control rods driven in.') { if (s.trip) return; s.trip = 1; s.tT = s.t; L.rods = 0; log(why, 'auto'); },
    quake(s, L, log, F) { if (!s.grid) return; s.grid = 0; s.shake = s.t; model.acts.scram(s, L, log, F, 'Magnitude 9.0 earthquake. The reactor shuts down automatically and correctly.'); log('Outside power lines fail. Emergency diesel generators start.', 'auto'); },
    wave(s, L, log, F) {
      if (s.seaW) return; s.seaW = 1; s.tw = s.t;
      if (L.wave <= L.wall) return log(`A ${L.wave} m wave meets a ${L.wall} m sea defence. The site stays dry.`, 'good');
      if (L.wave <= 10) return log(`A ${L.wave} m wave passes the ${L.wall} m sea defence but stops short of the buildings, which stand 10 m above the sea.`, 'good');
      s.flood = 1;
      if (F.high) return log(`A ${L.wave} m wave floods the site, but the generators and batteries sit above it and keep running.`, 'good');
      s.edg = 0; s.dc = 0;
      log(`A ${L.wave} m wave overtops the ${L.wall} m sea defence and the 10 m high site. The generators, switchgear and batteries flood.`, 'bad');
      if (!s.grid) { s.black = 1;
        if (F.failopen) { L.ic = 1; log('Design fix: with power lost, the passive cooling valves open by themselves.', 'good'); }
        else { L.ic = 0; log('Losing battery power looks like a pipe break to the valve logic, so it closes the one cooling system that needs no pumps.', 'bad'); } }
    },
  },
  step(s, L, dt, log, F) {
    const ac = s.grid || s.edg;
    if (!s.trip) s.n += (clamp((0.25 + 0.75 * L.rods / 100) * (0.45 + 0.55 * L.recirc / 100) * (L.rods < 3 ? 0 : 1)) - s.n) * clamp(dt / 20);
    else { s.n = decay(s.t - s.tT); L.rods = 0; }
    if (!s.dc && !F.failopen && L.ic) { L.ic = 0; log('No battery power: the cooling valve does not respond to its switch.', 'bad'); }
    const q = s.n; let icq = 0; const h = dt / 3600;
    if (L.inject > 0 && s.trip) s.icw = clamp(s.icw + 0.2 * h * L.inject / 100);
    if (L.ic && s.trip && s.icw > 0) { icq = Math.min(0.03, 0.03 * clamp(s.p / 20)); s.icw = clamp(s.icw - Math.min(q, icq) * 8.5 * h); }
    const cov = clamp(s.L / 0.5);
    if (!s.trip) { s.p += (70 - s.p) * 0.05; s.L += (1 - s.L) * 0.02; s.Tf += (290 + 810 * q - s.Tf) * 0.1; s.made = q; s.gone = q; s.t += dt; return; }
    // Steam that has to go somewhere
    const net = Math.max(0, q - icq) * (0.1 + 0.9 * cov);
    if (ac && s.rpv) {        // pumps and residual heat removal available
      s.L += (1 - s.L) * clamp(h * 6); s.p += ((L.ic ? 45 : 65) * Math.exp(-(s.t - s.tT) / 20000) + 1 - s.p) * clamp(h * 4);
      s.pc += (1 - s.pc) * h; s.gone = q; if (!s.black) L.inject = Math.max(L.inject, 0);
    } else {
      s.L -= net * 16.5 * h;
      if (icq > q) s.p += (6 - s.p) * h * 0.9; else if (s.rpv && !L.relief) s.p += (73 - s.p) * clamp(h * 3);
      const boil = net * 16.5 * h;
      s.pc += boil * 4.6 - (s.pc - 1) * 0.05 * h;
      s.gone = icq + (1 - cov) * 0;
    }
    if (L.relief && s.p > s.pc + 0.5) { const d = (s.p - s.pc - 0.3) * clamp(h * 5); s.p -= d; s.pc += d * 0.011; s.L -= d * 0.003; }
    if (L.inject > 0 && !ac) {
      const ok = clamp((9 - s.p) / 3); s.inj = ok;
      s.L += L.inject / 100 * 0.42 * h * ok; if (ok > 0) s.gone += L.inject / 100 * 0.012 * ok;
    } else s.inj = 0;
    s.L = clamp(s.L, 0, 1.05);
    // Fuel
    const bare = 1 - clamp(s.L / 0.48), wet = 285 * clamp(0.35 + s.p / 110) + 700 * s.n * 1;
    s.Tf += bare * q * 55 * (s.Tf > 1200 ? 1.7 : 1) * dt * (s.Tf < 2700 ? 1 : 0);
    s.Tf += (wet - s.Tf) * (1 - bare) ** 3 * clamp(dt * (bare > 0 && s.inj <= 0 ? 0.0009 : 0.006)); s.Tf = clamp(s.Tf, 60, 2700);
    if (s.Tf > 1200 && s.h2 < 1) { const d = Math.min(1 - s.h2, (s.Tf - 1100) * 8e-8 * dt); s.h2 += d; s.pc += d * 3.4; }
    if (s.Tf > 2000) s.melt = clamp(s.melt + bare * 7e-5 * dt);
    if (s.melt > 0.6 && s.rpv) { s.rpv = 0; log('Molten fuel breaks through the bottom of the reactor vessel.', 'bad'); }
    if (!s.rpv) s.p += (s.pc - s.p) * 0.05;
    // Containment: leaks above roughly twice its design pressure, into the building
    if (s.pc > 7.2 && s.Tf > 0) { const l = (s.pc - 7.2) * 0.9 * h; s.pc -= l; if (s.h2 > 0.1) { s.bh2 += l * 0.32; s.rad += l * 0.1 * (s.melt + .05); } if (!s.w1) { s.w1 = 1; log('Containment is far above its design pressure and starts to leak into the building.', 'bad'); } }
    if (L.vent) { const l = (s.pc - 1) * clamp(1.6 * h); s.pc -= l; if (s.melt > 0) { s.rad += l * (F.vent ? 0.0005 : 0.03); if (!F.vent) s.bh2 += l * 0.16 * s.h2; } }
    if (F.vent) s.bh2 = Math.max(0, s.bh2 - 0.4 * h);
    if (s.bh2 > 1 && !s.boom) { s.boom = 1; s.tb = s.t; s.rad += 0.1; log('Hydrogen that gathered under the roof explodes and tears the top off the reactor building.', 'bad'); }
    if (s.L < 0.5 && !s.w2) { s.w2 = 1; log('Water has boiled down to the top of the fuel.', 'bad'); }
    if (s.melt > 0.02 && !s.w3) { s.w3 = 1; log('Fuel is melting.', 'bad'); }
    if (s.icw <= 0.001 && L.ic && !s.w4) { s.w4 = 1; log('The passive cooling tank has run dry. It needs a refill from a fire engine.', 'bad'); }
    s.made = q; s.t += dt;
  },
  verdict(s) {
    if (s.boom) return [4, 'Building destroyed', 'The core has melted and a hydrogen explosion has opened the building.'];
    if (s.melt > 0.02) return [3, 'Meltdown', `About ${Math.round(s.melt * 100)}% of the core has melted. In 2011 essentially all of Unit 1 melted.`];
    if (s.L < 0.5) return [2, 'Core uncovered', 'Decay heat is boiling away the last of the water.'];
    if (s.black) return [1, 'Station blackout', 'No mains, no generators, no batteries.'];
    if (s.trip) return [0, 'Shut down', 'Pumps are carrying decay heat away.'];
    return [0, 'Normal', 'Water boils in the core and drives the turbine directly.'];
  },
};

const act = (n: keyof BwrActs): Act<BwrState> => (s, L, log, F) => model.acts[n](s, L, log, F);
const at0 = (h: number, m: number) => (h - 14) * 3600 + (m - 30) * 60; // Fukushima clock, from 14:30

/* ================= Fukushima ================= */
const fukScript: ScriptStep<BwrState>[] = [
  { t: 5, say: 'Fukushima Daiichi Unit 1, the afternoon of 11 March 2011. Water boils in the core and the steam drives the turbine directly.' },
  { t: at0(14, 46), do: act('quake'), say: '14:46. The earthquake cuts the power lines. The reactor shuts down and the diesel generators start. So far everything works.' },
  { t: at0(14, 52), do: (s, L) => { L.ic = 1; }, say: 'The isolation condenser starts. It is a tank of water that cools the reactor with no pumps at all.' },
  { t: at0(15, 3), do: (s, L) => { L.ic = 0; }, say: 'It cools faster than the rules allow, so operators switch it off and on by hand. At the wrong moment it happens to be off.' },
  { t: at0(15, 37), do: act('wave'), say: 'About 50 minutes after the quake a wave of around 14 metres arrives. The site was designed for 5.7. Generators, switchgear and batteries flood, and the control room goes dark.' },
  { t: at0(18, 20), say: 'The operators cannot see the water level and cannot tell whether the condenser is working. Managers offsite believe that it is.' },
  { t: at0(21, 30), say: 'A gauge brought back to life with car batteries says the core is still covered. It is wrong. The fuel is bare and heating.' },
  { t: at0(29, 50), do: (s, L) => { L.inject = 40; }, say: 'Before dawn, fire engines begin pumping in fresh water. By now the core has melted through the vessel.' },
  { t: at0(38, 30), do: (s, L) => { L.vent = 1; }, say: 'Workers finally open the vent by hand, in the dark and in high radiation. Pressure drops, but hydrogen reaches the building.' },
  { t: at0(43, 4), do: (s, L) => { L.inject = 100; }, say: 'Seawater goes in. The plant manager keeps it flowing in spite of an order to stop.' },
];
export const content: Content<BwrState> = {
  tab: 'Fukushima', kind: 'Boiling water reactor', year: '2011', place: 'Ōkuma, Japan', slug: 'fukushima', end: at0(44, 0), day: ['11 Mar', '12 Mar', '13 Mar'],
  title: 'Every backup in the same basement',
  replay: 'Replay 11 March 2011', script: fukScript,
  key: { t: at0(15, 42), label: 'Take over at 15:42', ask: 'Your turn. The lights are out and nothing electric works. Fire engines can add water, but only when the reactor pressure is low. The relief valve lowers pressure and also loses water. You have about two hours before the fuel is bare.' },
  levers: [
    { k: 'rods', label: 'Control rods withdrawn', min: 0, max: 100, unit: '%', hint: 'They enter from below in this design' },
    { k: 'recirc', label: 'Recirculation pumps', min: 0, max: 100, unit: '%', hint: 'More flow sweeps out steam and raises power' },
    { k: 'ic', label: 'Passive cooling (isolation condenser)', on: 'Open', off: 'Closed', toggle: 1 },
    { k: 'relief', label: 'Reactor relief valve', on: 'Open', off: 'Closed', toggle: 1 },
    { k: 'inject', label: 'Fire engine water', min: 0, max: 100, unit: '%', hint: 'Works only below about 9 bar' },
    { k: 'vent', label: 'Containment vent', on: 'Open', off: 'Closed', toggle: 1 },
    { k: 'wave', label: 'Tsunami height', min: 0, max: 20, step: 0.5, unit: ' m', hint: 'Set it before the wave arrives' },
    { k: 'wall', label: 'Sea defence height', min: 5.7, max: 20, step: 0.1, unit: ' m', hint: 'The buildings stand 10 m above the sea' },
  ],
  acts: [['quake', 'Earthquake'], ['wave', 'Tsunami'], ['scram', 'Shut down']],
  fixes: [
    ['high', 'Generators and batteries on high ground', 'Backups that one flood cannot reach'],
    ['failopen', 'Passive cooling opens when power is lost', 'It failed closed in 2011'],
    ['vent', 'Filtered vent and hydrogen removal', 'Lets pressure out without filling the building with gas'],
  ],
  gauges: (s, L) => {
    // s.tw is set by the wave, which is what makes the panel go dark; before that `late` is false either way.
    const dark = !s.dc, late = dark && s.t - (s.tw as number) > 5.5 * H;
    return [
      ['Water above the fuel', dark ? (late ? 'Covered' : 'No reading') : pct(Math.max(0, (s.L - 0.5) * 2)), s.L >= 0.5 ? `Covered, ${pct(Math.min(1, (s.L - 0.5) * 2))} of normal` : `${pct(1 - s.L * 2)} of the fuel is bare`, dark && s.L < 0.5],
      ['Passive cooling', dark ? 'Lamps out' : L.ic ? 'Open' : 'Closed', L.ic ? (s.icw > 0.01 ? 'Open and working' : 'Open but dry') : 'Closed', dark && !L.ic],
      ['Reactor pressure', dark ? 'No reading' : `${num(s.p)} bar`, `${num(s.p)} bar`, dark],
      ['Containment pressure', dark && !late ? 'No reading' : `${num(s.pc, 1)} bar`, `${num(s.pc, 1)} bar, designed for 5`, s.pc > 5.3],
      ['Hydrogen in the building', 'Not measured', s.boom ? 'Exploded' : s.bh2 > 0.02 ? `${pct(Math.min(1, s.bh2))} of the way to exploding` : 'None', s.bh2 > 0.02],
    ];
  },
  trends: [
    { label: 'Water level', f: s => s.L * 100, min: 0, max: 110, fmt: v => num(v) + '%', mark: 50, markLabel: 'top of fuel' },
    { label: 'Containment pressure', f: s => s.pc, min: 0, max: 10, fmt: v => num(v, 1) + ' bar', mark: 5.3, markLabel: 'design limit' },
    { label: 'Fuel temperature', f: s => s.Tf, min: 0, max: 2800, fmt: deg, mark: 1200, markLabel: 'cladding fails' },
  ],
  balance: { title: 'Heat made, heat carried off', rows: s => { const k = s.trip ? 40 : 1; return [['Heat made', Math.min(1, s.made * k), pct(s.made, s.trip ? 2 : 0)], ['Heat carried off', -Math.min(1, s.gone * k), pct(s.gone, s.trip ? 2 : 0)]]; },
    note: 'A share of full power. After shutdown the bars are drawn 40 times longer. One percent of this reactor is still about 14 megawatts.' },
  tries: [
    { label: 'Build a 15 m sea defence', say: 'The same quake and the same wave, with a higher wall. The generators keep running and the plant cools down.', set: { wall: 15 }, script: fukScript.slice(1, 5) },
    { label: 'Release pressure and add water at once', say: 'With the relief valve open and fire engines ready within half an hour, the core stays covered. In 2011 nobody was prepared to do this so quickly.', script: [...fukScript.slice(1, 5), { t: at0(16, 10), do: (s, L) => { L.relief = 1; L.inject = 100; }, say: 'The relief valve is opened and the fire engines start. The level dips, then recovers.' }, { t: at0(20, 0), do: (s, L) => { L.vent = 1; }, say: 'With the fuel intact, venting early releases mostly clean steam.' }] },
    { label: 'Slow the recirculation pumps', say: 'Less flow lets more steam build up in the core. Here steam lowers power, the opposite of Chernobyl.', script: [{ t: 200, over: { recirc: 30 }, sec: 300 }] },
  ],
  path: ['Fuel boils water', 'Steam goes straight to the turbine', 'Seawater condenses it', 'Pumps return the water', 'Backup power runs the pumps if the grid fails'],
  works: [
    ['One loop', 'There are no steam generators. Water boils in the core at about 70 bar and the steam spins the turbine directly. That is simpler, and it means the turbine side is slightly radioactive in use.'],
    ['Steam lowers power', 'The water slows the neutrons, so more steam means less power. Operators use this: pump speed works as a fine throttle.'],
    ['Cooling needs electricity', 'After shutdown, pumps must run for days. If the grid fails there are diesel generators, and behind them batteries. That defence works only if they do not all fail for the same reason.'],
  ],
  chain: [
    ['2008', 'org', 'An internal estimate gives a possible tsunami above 10 m. No prompt action follows.'],
    ['For decades', 'design', 'Generators, switchgear and batteries sit low in the buildings, so one flood takes them all.'],
    ['15:37', 'design', 'Loss of battery power makes the passive cooling valves close. The logic was written for a pipe break, not a blackout.'],
    ['That evening', 'people', 'Few on site have ever used the isolation condenser in earnest, and offsite managers assume it is running.'],
    ['Overnight', 'org', 'There is no practised plan for losing all power, so water and venting come many hours late.'],
    ['12 March, 15:36', 'design', 'Hydrogen leaks into the building and explodes. This also slows the work on the units next door.'],
  ],
  cost: 'Three reactors melted down and more than 100,000 people were evacuated. No one died of acute radiation sickness, but the evacuation itself cost many lives, mostly among the elderly.',
  lesson: 'Backups that share a weakness are one backup.',
  lessonText: 'The plant had spare generators and spare batteries. It did not have independence between them. Ask of every fallback: what single event takes this out together with the thing it protects? And choose the failure position on purpose, because "fail safe" depends on which failure you imagined.',
};

const plant: Plant<BwrState> = { model, content };
export default plant;
