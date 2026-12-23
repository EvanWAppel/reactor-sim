// Simplified teaching models. Each one keeps the feedback loops that mattered in the
// accident and drops the rest. Constants are tuned to reproduce the published timeline.
// Shape: M[id] = { dt, rate(s) sim-seconds per real second, init(fix), step(s,L,dt,log), acts }
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const psat = T => 1.06 * (Math.max(T, 100) / 100) ** 4;           // bar, T in °C
const decay = t => 0.066 * Math.max(t, 1) ** -0.2;                  // fraction of full power
const slew = (x, to, max) => x + clamp(to - x, -max, max);

// Point kinetics with one delayed group. rho in dollars, G = prompt generation time / beta.
function kinetics(s, rho, dt, G, lam = 0.077, src = 1e-9) {
  const a = 1 + lam * dt;
  let n = (s.n + dt * lam * s.C / a + src * dt) / (1 - dt * (rho - 1) / G - dt * lam * (dt / G) / a);
  if (!(n > 0) || n > 1e6) n = Math.max(s.n * 1.2, 1e-12);
  s.C = (s.C + dt * n / G) / a;
  s.n = n;
}

const M = {};

/* ---------- Pressurized water reactor: Three Mile Island 2 ---------- */
M.tmi = {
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
    const A = M.tmi.acts;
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

/* ---------- RBMK: Chernobyl 4 ---------- */
// Reactivity in dollars. Rods are counted as "equivalent rods", as the plant did.
M.rbmk = {
  dt: 0.05, start: 23 * 3600 + 10 * 60,
  rate: s => s.gone ? 1 : s.scram ? 0.8 : s.test ? 3 : 170,
  levers: { target: 1600, pumps: 80, rods: 38, auto: 1 },
  init: F => ({ t: 0, n: 0.5, C: 0.5 / 0.1 / 0.077, I: 0.5, X: 0.84, v: 0.697, f: 0.5, flow: 0.8, sp: 1600, scram: 0, x: 0, test: 0, tt: 0, gone: 0,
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
    if (s.gone) { s.n = Math.max(s.n * (1 - dt), decay(s.t - s.tg) ); s.t += dt; return; }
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
    if (s.first) { s.first = 0; const q = M.rbmk.parts(s, L, F); L.rods = clamp(L.rods + 10 * (q.rods + q.xenon + q.steam + q.heat), 0, 90); }
    s.r = M.rbmk.parts(s, L, F);
    let rho = s.r.rods + s.r.xenon + s.r.steam + s.r.heat + s.r.tip;
    s.rho = rho;
    if (!s.scram && L.auto) {
      s.sp = slew(s.sp, L.target, 2 * dt);
      const want = clamp(1.2 * (s.sp / 3200 - s.n) / Math.max(s.sp / 3200, 0.01), -0.25, 0.12);
      L.rods = clamp(L.rods + clamp(10 * (rho - want) * dt * 0.8, -1.2 * dt, 0.16 * dt + (s.test ? 0 : 1.2 * dt)), 0, 90);
    } else s.sp = s.n * 3200;
    if (F.interlock && !s.scram && L.rods < 26) M.rbmk.acts.scram(s, L, log, F, 'Design fix: too few rods are left in the core, so the reactor shuts itself down early.');
    if (s.scram) { s.x = clamp(s.x + dt / (F.tips ? 12 : 18)); L.target = 0; }
    const sub = Math.abs(rho) > 0.4 || s.scram ? 10 : 1;
    for (let i = 0; i < sub; i++) kinetics(s, Math.min(rho, 2.2), dt / sub, 0.1);
    s.peak = Math.max(s.peak, s.n);
    if (L.rods < 15 && !s.w1 && !s.scram) { s.w1 = 1; log('Fewer than 15 rods remain in the core, below the permitted minimum. The control room is not alerted.', 'bad'); }
    if (s.n * 3200 < 60 && !s.w2 && !s.scram) { s.w2 = 1; log('Power has almost collapsed. Xenon, which absorbs neutrons, keeps building up.', 'bad'); }
    if (s.scram && s.r.tip > 0.25 && !s.w3) { s.w3 = 1; log('The graphite tips push water out of the bottom of the core. For a few seconds the shutdown adds power.', 'bad'); }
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

/* ---------- Boiling water reactor: Fukushima Daiichi 1 ---------- */
M.bwr = {
  dt: 5, start: 14 * 3600 + 30 * 60,
  rate: s => s.black ? 1000 : 260,
  levers: { rods: 100, recirc: 100, ic: 0, relief: 0, inject: 0, vent: 0, wave: 14, wall: 5.7 },
  init: () => ({ t: 0, n: 1, L: 1, p: 70, pc: 1, Tf: 1100, melt: 0, h2: 0, bh2: 0, rad: 0, trip: 0, tT: 0, grid: 1, edg: 1, dc: 1, icw: 1, flood: 0, sea: 0,
    boom: 0, black: 0, seaW: 0, rpv: 1, made: 1, gone: 1 }),
  acts: {
    scram(s, L, log, F, why = 'Control rods driven in.') { if (s.trip) return; s.trip = 1; s.tT = s.t; L.rods = 0; log(why, 'auto'); },
    quake(s, L, log, F) { if (!s.grid) return; s.grid = 0; s.shake = s.t; M.bwr.acts.scram(s, L, log, F, 'Magnitude 9.0 earthquake. The reactor shuts down automatically and correctly.'); log('Outside power lines fail. Emergency diesel generators start.', 'auto'); },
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
    let q = s.n, icq = 0; const h = dt / 3600;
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

/* ---------- Air-cooled graphite pile: Windscale 1 ---------- */
M.pile = {
  dt: 30, start: 17 * 3600,
  rate: s => 3600,
  levers: { rods: 100, fans: 100, damper: 1, water: 0 },
  init: () => ({ t: 0, n: 1, T: 150, Th: 175, W: 1, Wh: 1, fire: 0, fuel: 1, rad: 0, rel: 0, wet: 0, made: 1, gone: 1, peak: 175 }),
  acts: { scram(s, L, log) { L.rods = 0; log('Control rods pushed fully in. Nuclear heating stops.', 'human'); } },
  step(s, L, dt, log, F) {
    const h = dt / 3600;
    s.n += (L.rods / 100 - s.n) * clamp(h * 20);
    const air = L.fans / 100, open = L.damper ? 1 : 0, loss = open * 6 * air + (open ? 0.045 : 0.02);
    // Stored (Wigner) energy lets go once graphite is warm enough, and heats itself further.
    const rel = (T, W) => W * clamp(0.22 * Math.exp((T - 250) / 24), 0, 0.5);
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

/* ---------- Small boiling reactor: SL-1 ---------- */
M.sl1 = {
  dt: 0.002, start: 21 * 3600 + 60,
  rate: s => s.slow ? 0.012 : s.gone ? 0.25 : 1.6,
  levers: { rod: 0, speed: 1, boron: 100, bank: 0 },
  init: () => ({ t: 0, n: 1e-9, C: 1e-9 / 0.0043 / 0.077 * 0.5, z: 0, E: 0, Etot: 0, gone: 0, slow: 0, rho: -10, peak: 0, jump: 0, vj: 0 }),
  acts: {
    scram(s, L, log) { L.rod = 0; L.speed = 60; log('Rod dropped.', 'human'); },
    yank(s, L, log) { L.speed = 90; L.rod = 20; log('The rod is lifted by hand, about 20 inches in a fraction of a second.', 'human'); },
  },
  // Reactivity in dollars. The centre rod alone could take the original core critical at about 17 inches.
  worth(z, L, F) {
    const f = x => x / 30 - Math.sin(2 * Math.PI * x / 30) / (2 * Math.PI);
    const k = F.share ? 0.22 : 1;
    return 17.6 * k * (f(z) - f(16.7)) - (F.share ? 6 : 0) + (100 - L.boron) * 0.05;
  },
  step(s, L, dt, log, F) {
    if (s.gone) {
      if (s.t - s.tg > 0.03) { s.vj -= 9.8 * dt; s.jump = Math.max(0, s.jump + s.vj * dt); if (s.jump === 0) s.vj = 0; }
      s.n = Math.max(s.n * (1 - dt * 40), 1e-3); s.slow = s.t - s.tg < 0.03 ? 1 : 0; s.t += dt; return;
    }
    if (F.stop && L.rod > 5 ) { L.rod = 5; if (!s.w0) { s.w0 = 1; log('Design fix: a mechanical stop catches the rod at 5 inches.', 'good'); } }
    s.z = slew(s.z, L.rod, L.speed * dt);
    const ext = M.sl1.worth(s.z, L, F);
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
if (typeof module !== 'undefined') module.exports = { M, clamp };
