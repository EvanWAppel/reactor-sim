// Page wiring: builds the panels from R, runs the frame loop, handles input. Physics lives in models.js.
{
const $ = i => document.getElementById(i), IDS = Object.keys(R), SPEEDS = [1, 3, 0.4];
const put = (i, h) => { $(i).innerHTML = h; };
let run, cur, fixes = {}, paused = false, sp = 0, last = 0, logN = -1, drag = null, sayWas = '';
const store = { get() { try { return JSON.parse(localStorage.getItem('reactor-sim') || '{}'); } catch { return {}; } }, set(v) { try { localStorage.setItem('reactor-sim', JSON.stringify(v)); } catch { /* storage blocked: remembering the tab is optional */ } } };
const q = id => $('draw').querySelector('#' + id);

put('tabs', IDS.map(k => `<a href="#${R[k].slug}" data-k="${k}">${R[k].tab}<span>${R[k].kind}, ${R[k].year}</span></a>`).join(''));
put('pat', `<thead><tr><th></th>${IDS.map(k => `<th>${R[k].tab}</th>`).join('')}</tr></thead><tbody>${PATTERNS.map(r => `<tr>${r.map((c, i) => `<td${i ? ` data-l="${R[IDS[i - 1]].tab}"` : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody>`);
put('prin', PRINCIPLES.map(([a, b]) => `<div><h3>${a}</h3><p>${b}</p></div>`).join(''));
put('src', SOURCES.map(([a, b]) => `<li><a href="${b}">${a}</a></li>`).join(''));

function open(id, kind = 'normal') {
  cur = id; const r = R[id]; fixes = {}; phase = {};
  document.querySelectorAll('#tabs a').forEach(a => a.dataset.k === id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  put('modes', `<button data-m="normal">Normal operation</button><button data-m="replay">${r.replay}</button><button data-m="key">${r.key.label}</button>`);
  put('draw', `<svg viewBox="0 0 820 480" role="img" aria-label="Cutaway drawing of the ${r.kind.toLowerCase()} at ${r.tab}">${PLANTS[id].svg()}</svg>`);
  put('levers', r.levers.map(l => l.toggle ? `<div class="lev tog"><span class="lab" id="l-${l.k}">${l.label}</span><button data-t="${l.k}" id="i-${l.k}" aria-describedby="l-${l.k}"></button></div>`
    : `<div class="lev"><label for="i-${l.k}">${l.label}<output id="o-${l.k}"></output></label><input type="range" id="i-${l.k}" data-r="${l.k}" min="${l.min}" max="${l.max}" step="${l.step || 1}"><small>${l.hint}</small></div>`).join(''));
  put('acts', r.acts.map(([k, t]) => `<button class="hot" data-a="${k}">${t}</button>`).join(''));
  put('fixes', r.fixes.map(([k, a, b]) => `<label class="fix"><input type="checkbox" data-f="${k}" id="f-${k}"><span><b>${a}</b><small>${b}</small></span></label>`).join(''));
  put('trends', r.trends.map((t, i) => `<div class="tr"><div><span>${t.label}</span><b id="tv${i}"></b></div><svg viewBox="0 0 400 58" preserveAspectRatio="none" aria-hidden="true">${t.mark != null ? `<line x1="0" x2="400" y1="${ty(t, t.mark)}" y2="${ty(t, t.mark)}"/>` : ''}<path id="tp${i}"/></svg>${t.markLabel ? `<em>Dashed line: ${t.markLabel}, ${t.fmt(t.mark)}</em>` : ''}</div>`).join(''));
  $('balt').textContent = r.balance.title; $('baln').textContent = r.balance.note;
  put('tries', r.tries.map((t, i) => `<button data-m="${i}" style="text-align:left">${t.label}</button>`).join(''));
  put('path', r.path.map(p => `<li>${p}</li>`).join('')); put('works', r.works.map(([a, b]) => `<div><h3>${a}</h3><p>${b}</p></div>`).join(''));
  const T = { design: 'Design', people: 'People', org: 'Organization' }, n = k => r.chain.filter(c => c[1] === k).length;
  $('ct').textContent = `${r.tab}, ${r.year}: ${r.title.charAt(0).toLowerCase() + r.title.slice(1)}`;
  put('split', ['design', 'org', 'people'].filter(n).map(k => `<span class="${k}" style="flex:${n(k)} 1 auto">${T[k]}, ${n(k)} of ${r.chain.length}</span>`).join(''));
  put('chain', r.chain.map(([a, k, b]) => `<li><b>${a}</b><span class="tag ${k}">${T[k]}</span><p>${b}</p></li>`).join(''));
  $('cost').textContent = r.cost; $('lesson').textContent = r.lesson; $('lessont').textContent = r.lessonText;
  run = new Run(id, fixes); start(kind);
}
function ty(t, v) { const f = t.log ? (Math.log10(Math.max(v, t.min)) - Math.log10(t.min)) / (Math.log10(t.max) - Math.log10(t.min)) : (v - t.min) / (t.max - t.min); return (55 - 52 * clamp(f)).toFixed(1); }
function start(kind) {
  run.fixes = fixes; run.load(kind); logN = -1; sayWas = ''; setPause(kind === 'key');
  document.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === String(kind)));
  document.querySelectorAll('[data-f]').forEach(b => b.checked = !!run.F[b.dataset.f]); paint(0);
  store.set({ id: cur });
}
function setPause(p) { paused = p; $('play').textContent = run.over ? 'Run again' : p ? 'Play' : 'Pause'; }

function paint(dt) {
  const { s, L, r, m, F } = run; F_ = F;
  PLANTS[run.id].draw(q, s, L, F, dt);
  $('clock').textContent = run.kind === 'normal' ? 'Normal operation' : run.clock();
  const v = m.verdict(s, L), el = $('verdict'); el.textContent = v[1]; el.dataset.l = v[0]; el.hidden = $('blind').checked;
  const blind = $('blind').checked, say = run.over ? `${run.took || run.kind !== 'replay' ? 'End of this run. ' : 'End of the replay. '}${$('blind').checked ? '' : v[1] + '. '}${v[2]}` : blind && (run.took || !run.say) ? 'You have the controls. Work from the gauges.' : run.took === 'key' ? v[2] : run.took ? 'You have the controls. The run no longer follows history. ' + v[2] : run.say || v[2] + (run.kind === 'normal' ? ' Move a control to see what it does, or start the replay to see how it failed.' : '');
  if (say !== sayWas) { const p = document.createElement('p'); p.textContent = say; $('say').replaceChildren(p); sayWas = say; }
  for (const l of r.levers) {
    const i = $('i-' + l.k), val = L[l.k];
    if (l.toggle) { i.textContent = val ? l.on : l.off; i.setAttribute('aria-pressed', !!val); }
    else { if (drag !== l.k) i.value = val; $('o-' + l.k).textContent = num(val, l.step && l.step < 1 ? (l.step < 0.1 ? 2 : 1) : 0) + l.unit; }
  }
  $('realh').hidden = blind; $('veil').hidden = !blind;
  put('gauges', r.gauges(s, L).map(([a, b, c, bad]) => `<tr class="${bad && !blind ? 'lie' : ''}"><th scope="row">${a}</th><td>${b}</td>${blind ? '' : `<td>${c}</td>`}</tr>`).join(''));
  const h = run.hist, t0 = h[0][0], span = Math.max(s.t - t0, 1e-6);
  r.trends.forEach((t, i) => { $('tp' + i).setAttribute('d', 'M' + h.map(p => `${((p[0] - t0) / span * 400).toFixed(1)} ${ty(t, p[i + 1])}`).join('L')); $('tv' + i).textContent = blind ? 'Hidden' : t.fmt(t.f(s, L)); $('tp' + i).style.opacity = blind ? 0 : 1; });
  put('bal', blind ? '<span>Hidden</span>' : r.balance.rows(s, L).map(([a, f, t]) => { const w = Math.min(50, Math.abs(f) * 50); return `<span>${a}</span><i><u style="width:${w}%;${f < 0 ? 'right' : 'left'}:50%;background:var(--${f < 0 ? 'good' : 'redbg'})"></u></i><span>${t}</span>`; }).join(''));
  const seen = blind ? run.logs.filter(e => e.kind === 'auto' || e.kind === 'human') : run.logs;
  if (seen.length !== logN) { logN = seen.length; const keep = run.s.t;
    $('log').replaceChildren(...(logN ? seen : [{ text: 'Nothing has happened yet. A quiet log is what normal looks like.', kind: '' }]).map(e => { const li = document.createElement('li'); if (e.t != null) { const b = document.createElement('b'); run.s.t = e.t; b.textContent = run.clock(); li.append(b); } li.append(e.text); li.className = e.kind; return li; })); run.s.t = keep; }
  document.querySelectorAll('[data-a]').forEach(b => b.disabled = !!(((run.id === 'rbmk' || run.id === 'sl1') && s.gone) || (b.dataset.a === 'scram' && (s.trip || s.scram)) || (b.dataset.a === 'test' && (s.test || s.scram)) || (b.dataset.a === 'quake' && !s.grid) || (b.dataset.a === 'wave' && s.seaW) || (b.dataset.a === 'loseFeed' && s.stuck)));
}
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05); last = now;
  if (!paused && !document.hidden) { run.advance(dt, SPEEDS[sp]); paint(dt); if (run.over) setPause(true); }
  requestAnimationFrame(frame);
}
const lg = (a, b) => run.log(a, b);
function resume() { if (run.over) { run.over = false; run.end = Infinity; } setPause(false); }

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.m) { start(isNaN(d.m) ? d.m : +d.m); if (!isNaN(d.m) && innerWidth < 861) $('sim').scrollIntoView(); }
  else if (d.a) { if (run.kind === 'normal') { run.kind = 'free'; } run.touch(); run.m.acts[d.a](run.s, run.L, lg, run.F); resume(); }
  else if (d.t) { if (run.kind === 'normal') run.kind = 'free'; run.touch(); run.L[d.t] = run.L[d.t] ? 0 : 1; if (run.kind !== 'key') resume(); paint(0); }
  else if (b.id === 'play') { if (run.over) start(run.kind === 'free' ? 'normal' : run.kind); else { setPause(!paused); } }
  else if (b.id === 'speed') { sp = (sp + 1) % 3; b.textContent = `Speed ${['1', '3', '0.4'][sp]}×`; }
});
document.addEventListener('input', e => {
  const d = e.target.dataset; if (e.target.id === 'blind') return paint(0);
  if (d.r) { drag = d.r; if (run.kind === 'normal') run.kind = 'free'; run.touch(); run.L[d.r] = +e.target.value; if (run.id === 'rbmk' && d.r === 'rods') run.L.auto = 0; if (run.over) resume(); paint(0); }
  if (d.f) { fixes[d.f] = e.target.checked ? 1 : 0; const k = run.kind === 'free' ? 'normal' : run.kind; start(k); }
});
document.addEventListener('change', () => drag = null); document.addEventListener('pointerup', () => drag = null);
const byHash = () => IDS.find(k => R[k].slug === location.hash.slice(1));
addEventListener('hashchange', () => { const k = byHash(); if (k && k !== cur) open(k); });
const boot = d => { const id = byHash() || (R[d?.id] ? d.id : null) || (R[store.get().id] ? store.get().id : 'tmi'); open(id); if (d?.fixes) { fixes = d.fixes; start(run.kind); } last = performance.now(); requestAnimationFrame(frame); };
window.claude?.hot?.snapshot?.(() => ({ id: cur, fixes }));
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
window.__sim = { get run() { return run; }, open, start, paint, setPause };
}
