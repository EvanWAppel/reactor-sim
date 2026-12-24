// Three Mile Island Unit 2, a pressurized water reactor (1979).
// Ported verbatim from v1 models.js and content.js; the parity test holds it to v1.
import { clamp, decay, psat } from '../physics';
import { deg, num, pct } from '../format';
import type { Act, Content, Fixes, Levers, Log, Model, Plant, ScriptStep } from '../types';

export interface TmiState {
  t: number; n: number; T: number; p: number; M: number; sg: number; Tf: number; melt: number; h2: number; rad: number;
  porv: number; stuck: number; trip: number; tT: number; lvl: number; cov: number; boil: number; hpiAuto: number;
  made: number; gone: number; leak: number; lowT: number;
  w1?: number; w2?: number; w3?: number; w4?: number;
}

type TmiActs = {
  scram(s: TmiState, L: Levers, log: Log, F: Fixes, why?: string): void;
  loseFeed: Act<TmiState>;
};

/* ---------- Pressurized water reactor: Three Mile Island 2 ---------- */
export const model: Model<TmiState> & { acts: TmiActs } = {
  dt: 1, start: 4 * 3600,
  rate: s => s.t < 300 ? 12 : 130,
  levers: { rods: 100, pumps: 100, feed: 100, hpi: 0, block: 1 },
  init: () => ({ t: 0, n: 1, T: 305, p: 150, M: 1, sg: 1, Tf: 900, melt: 0, h2: 0, rad: 0, porv: 0, stuck: 0,
    trip: 0, tT: 0, lvl: 50, cov: 1, boil: 0, hpiAuto: 0, made: 1, gone: 1, leak: 0, lowT: 0 }),
  acts: {
    scram(s, L, log, F, why = 'Reactor trip: all control rods drop in.') { if (s.trip) return; s.trip = 1; s.tT = s.t; L.rods = 0; log(why, 'auto'); },
    loseFeed(s, L, log) { L.feed = 0; s.stuck = 1; log('Main feedwater pumps stop. The steam generators begin to boil dry.', 'bad'); },
  },
  step(s, L, dt, log, F) {
    const A = model.acts;
    if (s.trip) { L.rods = 0; s.n = decay(s.t - s.tT); }
    else s.n += (clamp(L.rods / 100 - 0.012 * (s.T - 305), 0, 1.15) - s.n) * dt / 12;
    // Relief valve: opens on high pressure, and in this plant it does not close again.
    if (s.p > 155 && !s.porv) { s.porv = 1; log('Pressure is high. The relief valve on the pressurizer opens, as designed.', 'auto'); }
    if (s.porv && s.p < 150 && !s.stuck) { s.porv = 0; log('Relief valve closes again.', 'auto'); }
    if (s.porv && s.p < 150 && s.stuck === 1) { s.stuck = 2; log('The relief valve is told to close. It sticks open. The panel light goes out as if it had closed.', 'bad'); }
    if (s.p > 162 && !s.trip) A.scram(s, L, log, F, 'High pressure trips the reactor automatically. Only decay heat remains.');
    if (F.autoblock && s.stuck === 2 && L.block) { if ((s.lowT += dt) > 90) { L.block = 0; log('Design fix: pressure kept falling after the valve should have closed, so a backup valve closes by itself.', 'good'); } }
    // Emergency cooling starts itself on low pressure.
    if (s.p < 113 && !s.hpiAuto && s.trip) { s.hpiAuto = 1; L.hpi = 100; log('Low pressure starts emergency cooling automatically.', 'auto'); }
    if (F.interlock && s.hpiAuto && s.p < 1.35 * psat(s.T) && L.hpi < 100) { L.hpi = 100; log('Design fix: emergency cooling cannot be cut while the water is close to boiling.', 'good'); }
    const open = s.porv && L.block ? 1 : 0, relief = s.p > 170 ? 1 : 0;
    s.leak = (open + relief) * 0.0084 / 60 * (s.p / 70) * clamp(s.M * 3);
    const hpi = L.hpi / 100 * 0.0165 / 60;
    // Heat removal by the steam generators needs water on both sides.
    const flow = L.pumps > 5 ? L.pumps / 100 : (s.M > 0.88 ? 0.06 : 0);
    const qsg = Math.max(0, clamp(flow) * clamp(s.sg * 1.25) * (s.T - 280) / 25);
    s.sg = clamp(s.sg + (L.feed / 100 - qsg) * dt / 25);
    s.cov = L.pumps > 5 ? clamp((s.M - 0.2) / 0.2) : clamp((s.M - 0.3) / 0.33);
    const toWater = s.n * (0.15 + 0.85 * s.cov);
    const boiling = s.p <= psat(s.T) + 0.5;
    const dT = 2.2 * (toWater - qsg) / Math.max(s.M, 0.25) - hpi * (s.T - 30) / Math.max(s.M, 0.25) - (boiling ? s.leak * 150 / Math.max(s.M, 0.25) : 0);
    s.T = clamp(s.T + dT * dt, 60, 370);
    s.M = clamp(s.M + (hpi - s.leak) * dt, 0.05, 1.06);
    if (s.M >= 1.05 && L.hpi > 0) s.p += 0.01 * dt;
    s.p += ((dT > 0 ? 1.6 : 1.0) * dT + (s.M > 0.9 && !open ? (150 - s.p) * 0.003 : 0) - (open || relief ? 0.33 * (s.p / 150) : 0)) * dt;
    s.p = clamp(s.p, psat(s.T), 185);
    if (boiling !== !!s.boil) { s.boil = boiling ? 1 : 0; if (boiling && s.trip && !s.w4) { s.w4 = 1; log('Pressure has fallen so far that the reactor water itself starts to boil. Steam bubbles spread through the pipes.', 'bad'); } }
    // Pressurizer level: boiling elsewhere pushes water up into it, so it reads high while water is being lost.
    const lt = open && s.boil ? 100 : clamp(50 + (s.T - 305) * 0.9 + (s.M - 1) * 60 + (open ? 12 : 0), 0, 100);
    s.lvl += (lt - s.lvl) * dt / 130;
    // Fuel
    const wet = s.T + 595 * s.n;
    const heat = (1 - s.cov) * s.n * 60 * (s.Tf > 1200 ? 1.9 : 1);
    s.Tf += (heat + (wet - s.Tf) * s.cov ** 2 * 0.03) * dt; s.Tf = clamp(s.Tf, 60, 2700);
    if (s.Tf > 1200) { s.h2 = clamp(s.h2 + (s.Tf - 1100) * 1.1e-7 * dt); }
    if (s.Tf > 1900) s.melt = clamp(s.melt + (1 - s.cov) * 1.5e-4 * dt);
    if (s.Tf > 1200 && s.leak + hpi > 0) s.rad += (s.melt + 0.1) * dt * 1e-5;
    if (s.Tf > 1200 && !s.w1) { s.w1 = 1; log('Bare fuel passes 1,200 °C. Its metal cladding reacts with steam and makes hydrogen.', 'bad'); }
    if (s.melt > 0.02 && !s.w2) { s.w2 = 1; log('Fuel is melting.', 'bad'); }
    if (s.cov < 0.95 && !s.w3) { s.w3 = 1; log('The top of the core is uncovered. No instrument in the control room shows this.', 'bad'); }
    s.made = s.n; s.gone = qsg + (hpi * (s.T - 30) + (boiling ? s.leak * 150 : 0)) / 2.2;
    s.t += dt;
  },
  verdict(s) {
    if (s.melt > 0.02) return [3, 'Core damage', `About ${Math.round(s.melt * 100)}% of the core has melted. Roughly half melted in 1979.`];
    if (s.cov < 0.95) return [2, 'Core uncovered', 'Fuel is standing in steam and heating up.'];
    if (s.stuck === 2 && s.leak > 0) return [1, 'Losing water', 'Coolant is escaping through the open relief valve.'];
    if (s.trip) return [s.T > 330 ? 1 : 0, s.T > 330 ? 'Overheating' : 'Shut down', 'The chain reaction has stopped. Decay heat still has to be carried away.'];
    return [0, 'Normal', 'Heat made in the core equals heat carried away by the steam generators.'];
  },
};

const act = (n: keyof TmiActs): Act<TmiState> => (s, L, log, F) => model.acts[n](s, L, log, F);

const tmiScript: ScriptStep<TmiState>[] = [
  { t: 2, say: 'Three Mile Island Unit 2 is running at 97% power, a little before 4 a.m. Water under high pressure carries heat from the core to the steam generators.' },
  { t: 37, do: act('loseFeed'), say: 'The feedwater pumps trip. The steam generators lose their water supply, so heat stops leaving the reactor. The emergency pumps start, but valves left closed after a test block them.' },
  { t: 80, say: 'The reactor has shut itself down, as designed. The relief valve was told to close and has stuck open. The panel light only reports the command, so it shows the valve as shut.' },
  { t: 320, do: (s, L) => { if (L.hpi) L.hpi = 9; }, say: 'Emergency cooling came on by itself. The operators see the pressurizer filling, fear it will go completely full, and cut the emergency water to a trickle.' },
  { t: 500, do: (s, L) => { L.feed = 12; }, say: 'Someone finds the closed emergency feedwater valves and opens them. The steam generators recover, but the reactor is still losing water through the relief valve.' },
  { t: 3000, say: 'Alarms are sounding by the hundred. The pressurizer still reads full. It reads full because steam elsewhere is pushing water into it.' },
  { t: 6000, do: (s, L) => { L.pumps = 0; }, say: 'The coolant pumps are shaking as they push steam and water together. The operators switch them off to save them. Steam and water separate, and the core starts to dry out.' },
  { t: 7600, say: 'The core is uncovered. Temperature readings have gone off the top of the scale, and people doubt the readings.' },
  { t: 142 * 60, do: (s, L) => { L.block = 0; }, say: '6:22 a.m. A fresh pair of eyes suspects the relief valve and closes the backup valve below it. The leak stops after more than two hours.' },
  { t: 200 * 60, do: (s, L) => { L.hpi = 100; }, say: 'Emergency water goes back to full flow and covers the core. In 1979 stable cooling took until that evening.' },
];
export const content: Content<TmiState> = {
  tab: 'Three Mile Island', kind: 'Pressurized water reactor', year: '1979', place: 'Pennsylvania, USA', slug: 'three-mile-island', end: 225 * 60,
  title: 'The valve that said it was shut',
  replay: 'Replay 28 March 1979', script: tmiScript,
  key: { t: 318, label: 'Take over at 04:05', ask: 'Your turn. Emergency cooling is running. The panel says the relief valve is shut and the pressurizer is nearly full. Pressure keeps falling. What do you do with the emergency water, and do you trust that light?' },
  levers: [
    { k: 'rods', label: 'Control rods withdrawn', min: 0, max: 100, unit: '%', hint: 'Out makes more power, in makes less' },
    { k: 'pumps', label: 'Reactor coolant pumps', min: 0, max: 100, unit: '%', hint: 'Move heat from the core to the steam generators' },
    { k: 'feed', label: 'Feedwater to steam generators', min: 0, max: 100, unit: '%', hint: 'Takes the heat out of the reactor building' },
    { k: 'hpi', label: 'Emergency core cooling', min: 0, max: 100, unit: '%', hint: 'Pumps cold water straight into the reactor' },
    { k: 'block', label: 'Backup valve below the relief valve', on: 'Open', off: 'Closed', toggle: 1 },
  ],
  acts: [['loseFeed', 'Fail the feedwater pumps'], ['scram', 'Trip the reactor']],
  fixes: [
    ['autoblock', 'Backup valve closes itself', 'If pressure keeps falling after the relief valve should have shut'],
    ['interlock', 'Emergency cooling cannot be cut early', 'Locked on while the water is close to boiling'],
  ],
  gauges: s => [
    ['Relief valve', s.porv && s.stuck !== 2 ? 'Open' : 'Shut', s.porv ? (s.leak > 0 ? 'Open, losing water' : 'Open, but backup valve is shut') : 'Shut', s.stuck === 2 && s.leak > 0],
    ['Water', `Pressurizer ${pct(s.lvl / 100)} full`, `Reactor holds ${pct(Math.min(s.M, 1))} of its water`, s.lvl > 75 && s.M < 0.9],
    ['Core covered', 'No gauge for this', pct(s.cov), s.cov < 0.97],
    ['Hottest fuel', s.Tf > 1000 && s.trip ? 'Off the scale, doubted' : 'Normal', deg(s.Tf), s.Tf > 1000 && s.trip > 0],
    ['Pressure', `${num(s.p)} bar`, `${num(s.p)} bar`, false],
  ],
  trends: [
    { label: 'Water in the reactor', f: s => s.M * 100, min: 0, max: 110, fmt: v => num(v) + '%' },
    { label: 'Pressure', f: s => s.p, min: 0, max: 180, fmt: v => num(v) + ' bar' },
    { label: 'Fuel temperature', f: s => s.Tf, min: 0, max: 2800, fmt: deg, mark: 1200, markLabel: 'cladding fails' },
  ],
  balance: { title: 'Water in, water out', rows: (s, L) => {
    const i = L.hpi / 100 * 0.0165 * 230, o = s.leak * 60 * 230;
    return [['Emergency cooling', i / 4.2, `+${num(i, 1)} t/min`], ['Leak', -o / 4.2, `−${num(o, 1)} t/min`], ['Heat made', Math.min(1, s.made * (s.trip ? 20 : 1)), pct(s.made, 1)], ['Heat carried off', -Math.min(1, s.gone * (s.trip ? 20 : 1)), pct(s.gone, 1)]];
  }, note: 'Heat is a share of full power. After a trip the heat bars are drawn 20 times longer so you can see them.' },
  tries: [
    { label: 'Leave emergency cooling alone', say: 'The same stuck valve, but nobody cuts the emergency water. It pours in faster than the valve lets it out, and the core stays covered.', script: tmiScript.slice(1, 3), more: [{ t: 500, do: (s, L) => { L.feed = 12; } }] },
    { label: 'Close the backup valve after 20 minutes', say: 'At the Davis-Besse plant 18 months earlier the crew met the same fault and caught it in about 20 minutes.', script: tmiScript.slice(1, 5), more: [{ t: 1240, do: (s, L) => { L.block = 0; L.hpi = 60; }, say: 'The backup valve is closed and the water is topped up. The plant recovers with an intact core.' }] },
    { label: 'Slow the coolant pumps at full power', say: 'With less flow the water leaves hotter. Hotter water is a poorer moderator, so power falls by itself. This feedback is what makes the design stable.', script: [{ t: 20, over: { pumps: 55 }, sec: 40 }] },
  ],
  path: ['Fuel heats water', 'Pressure stops it boiling', 'Steam generators make steam in a second loop', 'Turbine makes electricity', 'Cooling tower rejects the rest'],
  works: [
    ['Two separate loops', 'Water in the first loop is held near 155 bar, so it stays liquid above 300 °C. It heats a second loop through metal tubes. Water that has touched the core never reaches the turbine.'],
    ['It steadies itself', 'The same water slows the neutrons that keep the reaction going. If it gets hotter or boils, fewer neutrons are slowed and power drops.'],
    ['It never fully switches off', 'After shutdown, radioactive decay still makes about 6% of full power at first and about 1% after a couple of hours. Cooling has to continue for days.'],
  ],
  chain: [
    ['Before', 'org', 'A nearly identical stuck valve had been caught at Davis-Besse 18 months earlier. The warning did not reach this crew.'],
    ['Before', 'people', 'Emergency feedwater valves were left closed, probably after a test two days earlier.'],
    ['04:00', 'design', 'The relief valve sticks open. Its light shows what the valve was told to do, not what it did.'],
    ['Minutes later', 'people', 'Emergency cooling is throttled, because training stressed never letting the pressurizer fill.'],
    ['For 2 hours', 'design', 'No instrument shows the water level in the core, and hundreds of alarms arrive with no order of importance.'],
    ['06:22', 'people', 'The backup valve is closed. At least 45% of the core has melted or will melt.'],
  ],
  cost: 'The containment held. The NRC puts the average dose to nearby residents at about 1 millirem and found no detectable health effects. The reactor was lost.',
  lesson: 'Show the state of the thing, not the command you sent it.',
  lessonText: 'The operators made reasonable choices from false information. A status light wired to the command is the same mistake as a program that prints "saved" before checking the disk. After 1979 plants gained direct valve position and water level readings, better training simulators and a body for sharing near misses.',
};

const plant: Plant<TmiState> = { model, content };
export default plant;
