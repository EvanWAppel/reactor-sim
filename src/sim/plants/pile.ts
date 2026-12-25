// Windscale Pile 1, an air-cooled graphite pile (1957).
// Ported verbatim from v1 models.js and content.js; the parity test holds it to v1.
import { clamp } from '../physics';
import { deg, H, num, pct } from '../format';
import type { Content, Levers, Log, Model, Plant, ScriptStep } from '../types';

export interface PileState {
  t: number; n: number; T: number; Th: number; W: number; Wh: number; fire: number; fuel: number; rad: number;
  rel: number; wet: number; made: number; gone: number; peak: number;
  lit?: number; tl?: number; out?: number; w1?: number; w2?: number;
}

type PileActs = {
  scram(s: PileState, L: Levers, log: Log): void;
};

/* ---------- Air-cooled graphite pile: Windscale 1 ---------- */
export const model: Model<PileState> & { acts: PileActs } = {
  dt: 30, start: 17 * 3600,
  rate: () => 3600,
  levers: { rods: 100, fans: 100, damper: 1, water: 0 },
  init: () => ({ t: 0, n: 1, T: 150, Th: 175, W: 1, Wh: 1, fire: 0, fuel: 1, rad: 0, rel: 0, wet: 0, made: 1, gone: 1, peak: 175 }),
  acts: { scram(s, L, log) { L.rods = 0; log('Control rods pushed fully in. Nuclear heating stops.', 'human'); } },
  step(s, L, dt, log, F) {
    const h = dt / 3600;
    s.n += (L.rods / 100 - s.n) * clamp(h * 20);
    const air = L.fans / 100, open = L.damper ? 1 : 0, loss = open * 6 * air + (open ? 0.045 : 0.02);
    // Stored (Wigner) energy lets go once graphite is warm enough, and heats itself further.
    const rel = (T: number, W: number) => W * clamp(0.22 * Math.exp((T - 250) / 24), 0, 0.5);
    const a = rel(s.T, s.W), b = rel(s.Th, s.Wh);
    s.W = Math.max(0, s.W - a * h); s.Wh = Math.max(0, s.Wh - b * h);
    if (s.n > 0.3 && s.T < 180) { s.W = clamp(s.W + 0.004 * h); s.Wh = clamp(s.Wh + 0.004 * h); }
    s.rel = a;
    const dT = 800 * s.n + a * 130 - loss * (s.T - 20) + s.fire * 4;
    // Fire at the hot spot: oxidation heat rises with air, which is why more fan makes it worse.
    if (s.Th > 415 && !s.lit && !s.out && !F.co2) { s.lit = 1; s.tl = s.t; s.fire = 0.03; log('A fuel cartridge has burst in the hottest region and is burning. No thermocouple is close enough to show it.', 'bad'); }
    if (s.lit) {
      if (L.water && !s.wet) { s.wet = 1; log('Water goes in through fire hoses. The crew fear a hydrogen explosion, but it does not happen.', 'human'); }
      const starve = !open;
      const g = starve ? (s.wet ? -1.1 : -0.3) : (0.045 + 0.13 * air) * (s.wet ? 0.6 : 1);
      s.fire = clamp(s.fire + s.fire * g * h * (g > 0 ? 1 - s.fire : 1));
      s.fuel = clamp(s.fuel - s.fire * 0.006 * h);
      s.rad += s.fire * (0.15 + air) * open * h * 0.12;
      if (s.fire < 0.004) { s.lit = 0; s.out = 1; s.fire = 0; log('The fire is out.', 'good'); }
    }
    const fireT = s.fire > 0 ? 500 + 1100 * Math.sqrt(s.fire) : 0;
    const dH = 800 * s.n * 1.13 + b * 130 - loss * (s.Th - 20) * 0.98 - 0.06 * (s.Th - s.T) ;
    s.T = Math.max(20, (s.T + (dT + loss * s.T) * h) / (1 + loss * h));
    if (!s.lit) s.Th = Math.max(20, (s.Th + (dH + loss * 0.98 * s.Th) * h) / (1 + loss * 0.98 * h));
    if (s.wet && !s.lit) s.Th = Math.max(20, s.Th - 40 * h);
    if (s.lit) s.Th += (fireT - s.Th) * clamp(h * 0.8);
    s.peak = Math.max(s.peak, s.Th);
    s.made = 800 * s.n + a * 130 + s.fire * 600; s.gone = loss * (s.T - 20);
    if (a > 0.05 && !s.w1) { s.w1 = 1; log('Stored energy starts to release. The graphite now heats itself.', 'auto'); }
    if (s.fire > 0.15 && !s.w2) { s.w2 = 1; log('The fire has spread to many channels. Radioactive smoke is climbing the chimney.', 'bad'); }
    s.t += dt;
  },
  verdict(s) {
    if (s.lit && s.fire > 0.15) return [4, 'Reactor on fire', 'Uranium and graphite are burning in the air stream.'];
    if (s.lit) return [3, 'Hidden fire', 'Fuel is burning where no thermocouple can see it.'];
    if (s.out) return [3, 'Fire out, pile lost', 'The reactor never ran again.'];
    if (s.Th > 380) return [2, 'Hot spot', 'One region is much hotter than the instruments say.'];
    if (s.rel > 0.05) return [1, 'Anneal in progress', 'Stored energy is leaving the graphite.'];
    if (s.n > 0.004 && s.n < 0.5) return [1, 'Warming up', 'Nuclear heating is on with little or no cooling air.'];
    if (s.W < 0.35) return [0, 'Annealed safely', 'Stored energy is gone. Restart the fans to cool the pile.'];
    return [0, s.n > 0.5 ? 'Normal' : 'Low power', s.n > 0.5 ? 'Fans push air through the core and up the chimney.' : 'The pile is warm and still holds stored energy.'];
  },
};

const winScript: ScriptStep<PileState>[] = [
  { t: 60, say: 'Windscale Pile 1, October 1957. Fans push air through a block of graphite holding the uranium, and the air leaves up a tall chimney. The pile made plutonium for weapons, not electricity.' },
  { t: 2 * H, over: { fans: 0, rods: 3 }, sec: 1200, say: '7 October. The graphite has stored up energy from neutron damage. To release it on purpose the crew stops the fans and warms the pile gently, for the ninth time.' },
  { t: 5.6 * H, do: (s, L) => { L.rods = 0; }, say: 'The release seems to start and then die away in parts of the pile. The instruments show some areas cooling.' },
  { t: 18 * H, do: (s, L) => { L.rods = 6.5; }, say: '8 October. The crew heats the pile a second time. The thermocouples sit where the pile is hottest in normal running, which is not where it is hottest now.' },
  { t: 24 * H, do: (s, L) => { L.rods = 0; }, say: 'The nuclear heating is switched off. Somewhere no instrument can see, fuel has burst and begun to burn.' },
  { t: 59.5 * H, over: { fans: 20 }, sec: 1800, say: '10 October. Temperatures refuse to fall, so the crew does the usual thing and adds cooling air. The air feeds the fire.' },
  { t: 71.5 * H, do: (s, L) => { L.fans = 100; }, say: 'Someone looks into the pile and sees channels glowing red. The fans go to full in the hope of cooling them. It makes things worse.' },
  { t: 88 * H, do: (s, L) => { L.water = 1; }, say: '11 October. Carbon dioxide has failed. The crew turns fire hoses on the core, knowing that water on burning metal might explode. On its own it does not put the fire out.' },
  { t: 89.2 * H, do: (s, L) => { L.damper = 0; L.fans = 0; }, say: 'They shut off all the air. With nothing to breathe, the fire finally dies.' },
];
export const content: Content<PileState> = {
  tab: 'Windscale', kind: 'Air-cooled graphite pile', year: '1957', place: 'Cumberland, England', slug: 'windscale', end: 97 * H, day: ['7 Oct', '8 Oct', '9 Oct', '10 Oct', '11 Oct', '12 Oct'],
  title: 'Cooling air that fed the fire',
  replay: 'Replay 7 to 11 October 1957', script: winScript,
  key: { t: 71 * H, label: 'Take over at the fire', ask: 'Your turn. Channels in the middle of the pile are burning. You have fans, dampers and fire hoses. Which of them helps?' },
  levers: [
    { k: 'rods', label: 'Nuclear heating', min: 0, max: 100, step: 0.5, unit: '%', hint: 'Normal running is 100%. An anneal uses about 3%' },
    { k: 'fans', label: 'Cooling fans', min: 0, max: 100, unit: '%', hint: 'Cool the pile, and feed any fire' },
    { k: 'damper', label: 'Air dampers', on: 'Open', off: 'Shut', toggle: 1 },
    { k: 'water', label: 'Fire hoses', on: 'On', off: 'Off', toggle: 1 },
  ],
  acts: [['scram', 'Stop nuclear heating']],
  fixes: [
    ['nofilter', 'Take away the chimney filters', 'They were nearly left out as an expensive afterthought. See what they caught'],
    ['co2', 'Cool with carbon dioxide', 'A sealed gas loop, as in the reactors that came next. Nothing can burn'],
  ],
  gauges: (s, L, F) => [
    ['Pile temperature', deg(s.T), `Hot spot ${deg(s.Th)}`, s.Th - s.T > 60],
    ['Stored energy', 'Not measured', `${pct((s.W + s.Wh) / 2)} left`, s.W > 0.05 && s.rel > 0.05],
    ['Fire', s.fire > 0.22 ? 'Seen by eye' : 'No sign', s.lit ? `${pct(Math.min(1, s.fire * 0.12 + 0.002), 1)} of channels` : s.out ? 'Out' : 'None', !!s.lit && s.fire <= 0.22],
    ['Chimney radiation', s.fire > 0.1 ? 'Rising' : 'Normal', s.rad < 0.001 ? 'Nothing escaping' : `${num(s.rad * 440)} TBq of iodine and ${F.nofilter ? 'all' : '5%'} of the dust released`, s.fire > 0.1],
  ],
  trends: [
    { label: 'What the instruments say', f: s => s.T, min: 0, max: 1500, fmt: deg },
    { label: 'The hottest channel', f: s => s.Th, min: 0, max: 1500, fmt: deg, mark: 415, markLabel: 'fuel starts to burn' },
    { label: 'Size of the fire', f: s => s.fire * 100, min: 0, max: 100, fmt: v => num(v) + '%' },
  ],
  balance: { title: 'Heat in, heat out', rows: s => { const k = Math.max(s.made, s.gone, 40); return [['Heating', s.made / k, `${num(s.made)} °C/h`], ['Cooling', -s.gone / k, `${num(s.gone)} °C/h`]]; },
    note: 'How fast the whole block would warm up or cool down from each effect alone.' },
  tries: [
    { label: 'Anneal once, gently, then stop', say: 'Warm the pile until the release starts, then let it finish by itself. The energy goes and nothing burns.', script: [winScript[1], { t: 8 * H, do: (s, L) => { L.rods = 0; }, say: 'Heating stops while the release carries itself along.' }, { t: 30 * H, over: { fans: 100 }, sec: 1800, say: 'The stored energy is gone, so the fans can cool the pile safely.' }], end: 40 * H },
    { label: 'Shut the air off at first sight of fire', say: 'The dampers close as soon as the glow is seen, instead of turning the fans up. The release is a small part of what it was.', script: [...winScript.slice(1, 6), { t: 71.5 * H, do: (s, L) => { L.fans = 0; L.damper = 0; L.water = 1; }, say: 'Fans off, dampers shut, hoses on.' }] },
    { label: 'Fight it with more air', say: 'Fans at full from the first sign of trouble. Every extra breath of air makes more heat than it carries away.', script: [...winScript.slice(1, 5), { t: 34 * H, do: (s, L) => { L.fans = 100; }, say: 'Fans to full.' }] },
  ],
  path: ['Fans push in outside air', 'Air passes the fuel in open channels', 'Chimney carries the hot air away', 'Filters catch dust at the top', 'Fuel is pushed out the back for its plutonium'],
  works: [
    ['Simple and open', 'Uranium cartridges lie in horizontal channels through graphite. Air passes over them once and goes back outside. There is no sealed loop between the fuel and the sky.'],
    ['Graphite stores energy', 'Neutrons knock carbon atoms out of place. The strained graphite holds that energy until it is warmed, and then lets it go as heat. This is called Wigner energy, and it was barely understood when the piles were built.'],
    ['Annealing drains it', 'Every so often the pile is warmed on purpose so the energy leaves in a controlled way. The procedure was improvised on a machine that was never designed for it.'],
  ],
  chain: [
    ['Before', 'org', 'Pressure for bomb material brings hotter running, trimmed cartridge fins and flammable new loads. Staff warnings are set aside.'],
    ['Before', 'design', 'Air cools the core directly, so any fire is supplied with oxygen and open to the chimney.'],
    ['8 October', 'design', 'Thermocouples sit in positions chosen for normal running and miss the hot spot.'],
    ['8 October', 'people', 'A second nuclear heating is applied, in the words of the inquiry, "too soon and too rapidly".'],
    ['10 October', 'people', 'More air is added to bring the temperature down. It does the opposite.'],
    ['In time', 'design', 'Filters that John Cockcroft had insisted on, mocked as a folly, trap about 95% of the radioactive dust.'],
  ],
  cost: 'About 740 TBq of iodine-131 escaped, and milk from about 500 square kilometres was poured away. A 1988 official estimate was about 100 eventual fatal cancers. Blame first fell on staff, and the design background was kept quiet.',
  lesson: 'Check that your usual fix still helps outside the usual conditions.',
  lessonText: 'Air was the cure for a hot pile every day until the pile caught fire. Then the same lever did harm. The filters teach the other half: a safeguard added against an unlikely event looked wasteful until the one week it was needed.',
};

const plant: Plant<PileState> = { model, content };
export default plant;
