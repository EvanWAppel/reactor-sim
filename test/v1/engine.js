// Runs one reactor: applies scripts and ramps, steps the model, keeps history. No drawing here.
class Run {
  constructor(id, fixes, onLog) { this.id = id; this.m = M[id]; this.r = R[id]; this.fixes = fixes; this.onLog = onLog || (() => {}); this.load('normal'); }
  load(kind) {
    const m = this.m, r = this.r, tr = typeof kind === 'number' ? r.tries[kind] : null;
    this.kind = kind; this.F = { ...this.fixes }; (tr?.fix || []).forEach(k => this.F[k] = 1); F_ = this.F;
    this.L = { ...m.levers, ...(tr?.set || {}) }; this.s = m.init(this.F);
    if (kind === 'normal' && r.normal) this.warm();
    if (tr?.prime) { this.s.n = tr.prime; this.s.C = tr.prime / 0.0043 / 0.077; }
    this.script = kind === 'normal' ? [] : kind === 'replay' || kind === 'key' ? r.script : [...tr.script, ...(tr.more || [])].sort((a, b) => a.t - b.t);
    this.i = 0; this.ramps = []; this.say = kind === 'normal' ? null : tr ? tr.say : null; this.hold = tr ? 4 : 0;
    this.end = kind === 'normal' ? Infinity : tr?.end || r.end; this.over = false; this.took = false; this.hist = []; this.nextH = 0; this.hStep = 0;
    this.logs = []; this.acc = 0;
    if (kind === 'key') { while (this.s.t < r.key.t) this.tick(); this.script = []; this.ramps = []; this.say = r.key.ask; this.end = r.end * (this.id === 'sl1' ? 6 : 1.15); }
    if (kind === 'normal' || tr) { this.m.step(this.s, this.L, this.m.dt, () => {}, this.F); }
    this.sample();
  }
  warm() { // SL-1 opens already running at power, balanced by its own heat
    const s = this.s, L = this.L, r = this.r; L.rod = r.normal.rod; s.z = L.rod; s.normal = 1; s.w1 = 1;
    s.ext = this.m.worth(s.z, L, this.F);
    if (s.ext <= 0) return; s.E = s.ext / 0.0366; s.n = s.E / 5; s.C = s.n / 0.0043 / 0.077; s.rho = 0; s.fb = -s.ext; s.peak = s.n;
  }
  log(text, kind) { this.logs.unshift({ t: this.s.t, text, kind }); this.onLog(); }
  tick() {
    const { s, L, m } = this, lg = (a, b) => this.log(a, b);
    while (this.i < this.script.length && s.t >= this.script[this.i].t) {
      const e = this.script[this.i++];
      if (e.do) e.do(s, L, lg, this.F);
      if (e.over) for (const k in e.over) this.ramps.push({ k, a: L[k], b: e.over[k], t: s.t, d: e.sec });
      if (e.say) { this.say = e.say; this.hold = Math.max(3.5, e.say.length / 24); }
    }
    this.ramps = this.ramps.filter(q => { const u = Math.min(1, (s.t - q.t) / q.d); L[q.k] = q.a + (q.b - q.a) * u; return u < 1; });
    m.step(s, L, m.dt, lg, this.F);
    if (s.t >= this.nextH) this.sample();
  }
  sample() {
    this.hist.push([this.s.t, ...this.r.trends.map(q => q.f(this.s, this.L))]);
    if (this.hist.length > 700) { this.hist = this.hist.filter((_, i) => i % 2 === 0 || i > 660); }
    this.nextH = this.s.t + Math.max(this.m.dt, (this.rateNow || this.m.rate(this.s)) / 14);
  }
  advance(real, speed) {
    if (this.over) return;
    let rate = this.m.rate(this.s) * speed;
    const nx = this.script[this.i];                       // leave time to read before the next step
    if (this.hold > 0) { if (nx) rate = Math.min(rate, Math.max((nx.t - this.s.t) / this.hold, this.m.rate(this.s) * 0.01)); this.hold -= real * Math.max(1, speed); }
    this.rateNow = rate; this.acc += real * rate;
    let n = 0; const t0 = performance.now();
    while (this.acc >= this.m.dt) { this.tick(); this.acc -= this.m.dt; if (this.s.t >= this.end) { this.over = true; break; }
      const now = this.m.rate(this.s) * speed; if (now < rate * 0.5) { this.acc *= now / rate; rate = now; }
      if (++n % 200 === 0 && performance.now() - t0 > 12) { this.acc = 0; break; } }
  }
  touch() { if (this.kind === 'key') this.took = 'key'; if (this.i < this.script.length || this.ramps.length) { this.script = []; this.ramps = []; if (this.kind !== 'key') this.took = 'replay'; this.end = Math.max(this.end, this.s.t) * 1.3; } }
  clock() {
    const c = this.m.start + this.s.t, d = Math.floor(c / 86400), x = c % 86400, p = v => String(Math.floor(v)).padStart(2, '0');
    let o = `${p(x / 3600)}:${p(x % 3600 / 60)}`; if (this.m.rate(this.s) < 200) o += ':' + p(x % 60);
    if (this.id === 'sl1') o += (x % 1).toFixed(3).slice(1);
    return (this.r.day ? this.r.day[Math.min(d, this.r.day.length - 1)] + ' ' : '') + o;
  }
}
if (typeof module !== 'undefined') module.exports = { Run };
