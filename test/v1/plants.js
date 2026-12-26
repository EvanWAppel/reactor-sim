// Cutaway drawings. Each plant has svg() for the fixed parts and draw(q, s, L, F, dt) to move the live ones.
// q(id) finds an element. Colours come from CSS classes so both themes share one night-lit stage.
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const HEAT = [[20, [92, 116, 112]], [350, [120, 118, 104]], [900, [178, 92, 62]], [1300, [236, 98, 40]], [1900, [255, 176, 58]], [2700, [255, 246, 214]]];
function hot(T) { let i = 0; while (i < HEAT.length - 2 && T > HEAT[i + 1][0]) i++; const [a, b] = [HEAT[i], HEAT[i + 1]]; return `rgb(${mix(a[1], b[1], clamp((T - a[0]) / (b[0] - a[0]))).join()})`; }
const txt = (x, y, s, a = 'middle', c = '') => `<text x="${x}" y="${y}" text-anchor="${a}" class="${c}">${s}</text>`;
const pipe = (id, d, c = 'cool') => `<path d="${d}" class="pipe"/><path d="${d}" class="flow ${c}" id="${id}"/>`;
const bubbles = (id, n, x, y, w, h) => `<g id="${id}">` + Array.from({ length: n }, (_, i) => `<circle r="${3 + i % 4}" cx="${x + (i * 37 % 100) / 100 * w}" data-y="${y}" data-h="${h}" data-o="${(i * 61 % 100) / 100}" class="bub"/>`).join('') + '</g>';
const cells = (id, cols, rows, x, y, w, h, g = 2) => { let o = `<g id="${id}">`; const cw = w / cols, ch = h / rows; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) o += `<rect x="${(x + c * cw + g / 2).toFixed(1)}" y="${(y + r * ch + g / 2).toFixed(1)}" width="${(cw - g).toFixed(1)}" height="${(ch - g).toFixed(1)}"/>`; return o + '</g>'; };
const flame = (id, x, y, k) => `<g id="${id}" transform="translate(${x} ${y}) scale(${k})" visibility="hidden"><path d="M0 0C-34-8-40-46-18-70C-20-48-8-44-6-52C-10-84 8-100 18-118C16-88 44-66 38-32C36-12 20 0 0 0Z" fill="#e8481f"/><path d="M2-2C-16-8-20-30-6-46C-6-34 4-34 6-44C22-30 24-6 2-2Z" fill="#ffd257"/></g>`;
let phase = {};
const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const P_ = {
  flow(el, v, dt) { if (!el) return; el.style.opacity = v > 0.004 ? 1 : 0.12; if (calm) return; phase[el.id] = ((phase[el.id] || 0) - Math.min(v, 1.4) * 90 * dt) % 240; el.style.strokeDashoffset = phase[el.id]; },
  bub(g, v, dt, top) { if (!g) return; phase[g.id] = (phase[g.id] || 0) + (calm ? 0 : dt * 0.5); const n = g.children.length; [...g.children].forEach((c, i) => { const u = (phase[g.id] * (0.7 + i % 3 * 0.25) + +c.dataset.o) % 1, y = +c.dataset.y - u * c.dataset.h; c.setAttribute('cy', y); c.style.opacity = i < v * n && (top == null || y > top) ? 0.8 : 0; }); },
  show(el, on) { el.setAttribute('visibility', on ? 'visible' : 'hidden'); },
  lev(el, y0, h, f) { const v = Math.max(0, h * clamp(f)); el.setAttribute('y', y0 + h - v); el.setAttribute('height', v); },
  fuel(g, cols, rows, bareFrom, T, Tw, melt) { [...g.children].forEach((c, i) => { const r = Math.floor(i / cols), v = (r + 0.5) / rows; const mid = 1 - Math.abs(i % cols - (cols - 1) / 2) / cols; c.setAttribute('fill', hot(v < bareFrom ? T * (0.72 + 0.28 * mid) : Math.min(T, Tw * (0.75 + 0.35 * mid)))); c.style.opacity = v < bareFrom && melt > (r * 0.6 + (1 - mid) * 6) / rows + 0.02 ? 0.08 : 1; }); },
  flick(el, on, k, x, y) { P_.show(el, on); if (on) { const j = calm ? 1 : 1 + 0.07 * Math.sin(performance.now() / 70); el.setAttribute('transform', `translate(${x} ${y}) scale(${k} ${k * j})`); } },
};

const PLANTS = {};

PLANTS.tmi = {
  svg: () => `
  <path d="M30 440V170C30 20 480 20 480 170V440Z" class="dome"/>
  ${txt(24, 34, 'Containment building', 'start', 'dim')}
  <path d="M700 440C722 360 722 330 712 280H792C782 330 782 360 804 440Z" class="mass"/><g id="plume"><ellipse cx="750" cy="262" rx="42" ry="15" class="cloud"/><ellipse cx="768" cy="236" rx="32" ry="14" class="cloud"/><ellipse cx="744" cy="214" rx="22" ry="10" class="cloud"/></g>
  <rect x="0" y="440" width="820" height="40" class="ground"/>
  ${pipe('steam', 'M428 118V84H590V150', 'vap')}
  ${pipe('feedp', 'M600 300V352H456V262')}
  ${pipe('hot', 'M196 232H270V206H398V270', 'warm')}
  ${pipe('cold', 'M418 330V396H250V300H196')}
  ${pipe('hpip', 'M596 410H330V396')}
  <path d="M80 206C80 160 196 160 196 206V376C196 424 80 424 80 376Z" class="vessel"/>
  <clipPath id="rv"><path d="M88 208C88 170 188 170 188 208V374C188 414 88 414 88 374Z"/></clipPath>
  <g clip-path="url(#rv)"><rect x="88" y="170" width="100" height="250" class="vapor"/><rect id="rvw" x="88" width="100" class="water"/></g>
  ${cells('fuel', 8, 8, 100, 262, 76, 104)}
  <ellipse id="slump" cx="138" cy="392" rx="0" ry="9" fill="#ffd27a"/>
  <g id="rods">${[0, 1, 2, 3].map(i => `<rect x="${109 + i * 19}" y="110" width="5" height="150" class="rod"/>`).join('')}</g>
  ${bubbles('b1', 14, 98, 372, 80, 190)}
  <path d="M262 98C262 82 306 82 306 98V186C306 200 262 200 262 186Z" class="vessel"/><rect id="pzw" x="268" width="32" class="water"/><path d="M284 198V206" class="pipe"/>
  <path d="M284 86V70H346V150" class="pipe thin"/><path d="M284 86V70H346V150" class="flow vap thin" id="leakp"/>
  <g id="porv"><circle cx="318" cy="70" r="13" class="valve"/></g><g id="blk"><circle cx="346" cy="112" r="11" class="valve"/></g>
  <rect x="322" y="150" width="50" height="36" rx="10" class="vessel"/>
  ${txt(330, 48, 'Relief valve', 'middle', 'live" id="porvt')}${txt(364, 117, 'Backup', 'start')}
  <path d="M390 146C390 108 466 108 466 146V318C466 340 390 340 390 318Z" class="vessel"/><rect id="sgw" x="396" width="64" class="water2"/>
  <path d="M410 322V200C410 176 446 176 446 200V322" class="tube"/>${bubbles('b2', 8, 402, 300, 52, 150)}
  <circle cx="250" cy="396" r="17" class="pump"/><path id="imp" d="M250 383V409M237 396H263" class="blade"/>
  <path d="M556 150L640 122V210L556 182Z" class="turb"/><rect x="640" y="146" width="46" height="40" class="mass"/>${txt(664, 138, 'Turbine')}
  <rect x="556" y="222" width="90" height="78" rx="6" class="vessel"/><rect x="562" y="262" width="78" height="32" class="water2"/>${txt(601, 246, 'Condenser')}
  <rect x="592" y="388" width="84" height="44" rx="4" class="vessel"/><rect x="597" y="396" width="74" height="31" class="water"/>${txt(634, 380, 'Emergency water')}
  ${txt(138, 434, 'Reactor')}${txt(256, 92, 'Pressurizer', 'end')}${txt(486, 246, 'Steam', 'start')}${txt(486, 263, 'generator', 'start')}`,
  draw(q, s, L, F, dt) {
    P_.lev(q('rvw'), 170, 250, L.pumps > 5 && s.trip ? 1 : 0.08 + 0.18 + 0.44 * s.cov + 0.3 * clamp((s.M - 0.63) / 0.35)); q('rvw').style.opacity = L.pumps > 5 ? 0.35 + 0.65 * clamp((s.M - 0.2) / 0.7) : 1;
    P_.fuel(q('fuel'), 8, 8, 1 - s.cov, s.Tf, s.Tf, s.melt); q('slump').setAttribute('rx', 44 * Math.sqrt(s.melt));
    q('rods').setAttribute('transform', `translate(0 ${s.trip ? 100 : 100 - L.rods})`);
    P_.bub(q('b1'), s.boil ? 0.9 : 0, dt); P_.lev(q('pzw'), 92, 102, s.lvl / 100); P_.lev(q('sgw'), 126, 200, 0.12 + s.sg * 0.7);
    P_.bub(q('b2'), s.sg > 0.02 ? clamp(s.gone * 2) : 0, dt);
    const lk = s.leak > 0 ? 0.9 : 0; P_.flow(q('leakp'), lk, dt);
    q('porv').setAttribute('class', s.porv ? 'bad' : 'ok'); q('blk').setAttribute('class', L.block ? 'ok' : 'shut');
    q('porvt').textContent = s.stuck === 2 ? 'Relief valve, stuck open' : s.porv ? 'Relief valve, open' : 'Relief valve';
    const f = L.pumps / 100; P_.flow(q('hot'), f, dt); P_.flow(q('cold'), f, dt); P_.flow(q('steam'), s.trip ? s.gone * 3 : s.gone, dt); P_.flow(q('feedp'), L.feed / 100, dt); P_.flow(q('hpip'), L.hpi / 100, dt);
    phase.imp = (phase.imp || 0) + (calm ? 0 : f * 400 * dt); q('imp').setAttribute('transform', `rotate(${phase.imp} 250 396)`); q('plume').style.opacity = s.trip ? 0.12 : 0.85;
  },
};

PLANTS.rbmk = {
  svg: () => {
    const ch = [0, 1, 2, 3, 4, 5, 6, 7];
    return `
  <path d="M40 440V96L300 40L560 96V440Z" class="hall"/>${txt(44, 34, 'Reactor hall, no containment', 'start', 'dim')}
  <rect x="0" y="440" width="820" height="40" class="ground"/>
  <rect x="150" y="200" width="300" height="196" class="graphite"/>${ch.map(i => `<rect x="${166 + i * 36}" y="200" width="13" height="196" class="chan"/>`).join('')}
  <g id="glow">${ch.map(i => `<rect x="${166 + i * 36}" y="200" width="13" height="196"/>`).join('')}</g>
  ${cells('fuel', 8, 8, 161, 204, 288, 188, 23).replace(/width="13.0"/g, 'width="7"')}
  <g id="bs">${ch.map(i => bubbles('bb' + i, 7, 167 + i * 36, 392, 11, 190)).join('')}</g>
  <rect id="tipglow" x="150" y="346" width="300" height="50" fill="#ff5a36" opacity="0"/>
  <clipPath id="rc"><rect x="0" y="0" width="820" height="397"/></clipPath><g clip-path="url(#rc)"><g id="rodset">${ch.map(i => `<g><rect x="${184 + i * 36}" y="60" width="9" height="140" class="rod"/><rect x="${184 + i * 36}" y="222" width="9" height="122" class="tip"/><path d="M${188.5 + i * 36} 200V222" class="link"/></g>`).join('')}</g></g>
  <g id="lid"><rect x="138" y="176" width="324" height="22" rx="3" class="lid"/></g>
  ${pipe('up1', 'M150 214H104V152', 'vap')}${pipe('up2', 'M450 214H500V152', 'vap')}
  ${pipe('dn1', 'M74 152V420H166V398')}${pipe('dn2', 'M530 152V420H436V398')}
  <rect x="58" y="116" width="66" height="38" rx="19" class="vessel"/><rect x="66" y="136" width="50" height="14" rx="7" class="water"/>
  <rect x="476" y="116" width="66" height="38" rx="19" class="vessel"/><rect x="484" y="136" width="50" height="14" rx="7" class="water"/>
  ${pipe('st', 'M509 116V100H640V160', 'vap')}${pipe('rt', 'M652 300V360H530')}
  <path d="M602 160L690 130V222L602 192Z" class="turb"/><rect x="690" y="156" width="50" height="42" class="mass"/>${txt(716, 146, 'Turbine')}
  <rect x="604" y="232" width="92" height="70" rx="6" class="vessel"/><rect x="610" y="268" width="80" height="28" class="water2"/>${txt(650, 256, 'Condenser')}
  <circle cx="74" cy="330" r="16" class="pump"/><path id="imp" d="M74 318V342M62 330H86" class="blade"/><circle cx="530" cy="330" r="16" class="pump"/><path id="imp2" d="M530 318V342M518 330H542" class="blade"/>
  ${txt(300, 418, 'Graphite block')}${txt(92, 106, 'Steam drum')}${txt(98, 335, 'Pumps', 'start')}
  <g class="key"><rect x="600" y="384" width="9" height="26" class="rod"/>${txt(618, 402, 'Absorber, slows the reaction', 'start')}<rect x="600" y="414" width="9" height="22" class="tip"/>${txt(618, 430, 'Graphite tip, speeds it up', 'start')}</g>
  ${flame('fl', 300, 200, 0)}`; },
  draw(q, s, L, F, dt) {
    const g = [...q('rodset').children];
    g.forEach((el, i) => { const w = [1, .25, .6, .1, .15, .55, .2, .9][i]; let ins = clamp(L.rods / 46 * w, 0.0, 0.85); if (s.scram) ins = Math.max(ins, s.gone ? Math.min(s.x, 0.3) : s.x); el.setAttribute('transform', `translate(0 ${ins * 190})`); el.children[1].style.display = el.children[2].style.display = F.tips ? 'none' : ''; });
    const T = s.gone ? 2700 : 350 + 900 * s.f + 500 * clamp(s.n - 1, 0, 4); [...q('fuel').children].forEach((c, i) => c.setAttribute('fill', hot(T * (1 - Math.abs(Math.floor(i / 8) - 3.5) * 0.05))));
    q('glow').style.opacity = clamp(Math.log10(Math.max(s.n * 3200, 1)) / 5 - 0.25) * 0.9;
    [...q('bs').children].forEach(b => P_.bub(b, s.gone ? 1 : s.v, dt));
    q('tipglow').setAttribute('opacity', s.gone ? 0 : clamp(s.r?.tip || 0) * 0.75);
    q('lid').setAttribute('transform', s.gone ? 'rotate(-38 300 187) translate(40 -44)' : ''); P_.flick(q('fl'), s.gone, 1.5, 300, 262);
    const v = s.gone ? 0 : s.flow; ['dn1', 'dn2'].forEach(k => P_.flow(q(k), v, dt)); ['up1', 'up2'].forEach(k => P_.flow(q(k), s.gone ? 0 : s.v * 0.9, dt)); P_.flow(q('st'), s.test || s.gone ? 0 : s.n, dt); P_.flow(q('rt'), s.gone ? 0 : Math.max(0.06, s.n), dt);
    phase.imp = (phase.imp || 0) + (calm ? 0 : v * 400 * dt); q('imp').setAttribute('transform', `rotate(${phase.imp} 74 330)`); q('imp2').setAttribute('transform', `rotate(${phase.imp} 530 330)`);
  },
};

PLANTS.bwr = {
  svg: () => `
  <path d="M120 372H590V480H0V372Z" class="ground"/>
  <g id="roof"><path d="M96 150V56H400V150Z" class="hall"/></g><path d="M96 150H400V440H96Z" class="hall solid"/>
  <path d="M40 372L52 60H64L76 372Z" class="mass"/>${txt(58, 48, 'Vent stack')}
  <path id="ventp" d="M176 224H88V96H64" class="flow vap thin"/>
  <path d="M212 104H284L294 176C346 206 352 330 296 350H200C144 330 150 206 202 176Z" class="dry"/>
  <ellipse cx="146" cy="392" rx="34" ry="26" class="vessel"/><path d="M114 394H178C176 424 116 424 114 394Z" class="water2"/><ellipse cx="350" cy="392" rx="34" ry="26" class="vessel"/><path d="M318 394H382C380 424 320 424 318 394Z" class="water2"/>
  <path d="M188 316L156 372M308 316L340 372" class="pipe thin"/>
  <path d="M214 160C214 128 282 128 282 160V304C282 336 214 336 214 304Z" class="vessel"/>
  <clipPath id="rv"><path d="M220 162C220 136 276 136 276 162V302C276 328 220 328 220 302Z"/></clipPath><g clip-path="url(#rv)"><rect x="220" y="136" width="56" height="192" class="vapor"/><rect id="rvw" x="220" width="56" class="water"/></g>
  ${cells('fuel', 6, 7, 226, 224, 44, 74)}${bubbles('b1', 14, 226, 300, 44, 130)}
  <g id="rods">${[0, 1, 2].map(i => `<rect x="${234 + i * 12}" y="300" width="4" height="72" class="rod"/>`).join('')}</g>
  <ellipse id="slump" cx="248" cy="316" rx="0" ry="7" fill="#ffd27a"/><ellipse id="floor" cx="248" cy="346" rx="0" ry="7" fill="#ffd27a"/>
  <path d="M282 164H322V126" class="pipe thin"/><path id="icp" d="M282 164H322V126" class="flow vap thin"/><rect x="306" y="84" width="84" height="44" rx="5" class="vessel"/><rect id="icw" x="311" width="74" class="water"/>${txt(288, 78, 'Passive cooling', 'start')}
  <path id="rvp" d="M214 176H176V350L150 392" class="flow vap thin"/>
  ${pipe('st', 'M282 190H460V214', 'vap')}${pipe('rt', 'M470 330V346H400V252H282')}
  <path id="inj" d="M400 360H300V270H282" class="flow cool thin"/>
  <rect x="418" y="196" width="156" height="176" class="hall solid"/><path d="M432 214L492 194V256L432 236Z" class="turb"/><rect x="492" y="212" width="34" height="28" class="mass"/>${txt(580, 208, 'Turbine building', 'start')}
  <rect x="432" y="272" width="76" height="58" rx="5" class="vessel"/><rect x="437" y="300" width="66" height="25" class="water2"/>
  <rect x="418" y="372" width="156" height="60" class="base"/><g id="gen"><rect x="440" y="388" width="50" height="32" rx="3" class="genb"/><rect x="500" y="394" width="28" height="26" rx="2" class="genb"/></g>${txt(496, 450, '', 'middle', 'live" id="gent')}
  <g id="gas"><ellipse cx="248" cy="82" rx="130" ry="17" fill="#ffd257"/></g>${txt(248, 88, '', 'middle', 'live" id="gast')}
  <path id="sea" class="sea"/><rect id="wall" x="592" width="14" class="wall"/>
  <path d="M640 440H820" class="scale"/>${txt(812, 366, 'site level, 10 m', 'end', 'dim')}<path d="M590 372H820" class="dash"/>
  ${txt(700, 466, 'Sea')}<text id="wavet" x="700" y="200" text-anchor="middle" class="live"></text>
  <g id="truck"><rect x="372" y="348" width="36" height="20" rx="3" fill="#d6402c"/><circle cx="381" cy="370" r="5"/><circle cx="399" cy="370" r="5"/></g>
  ${flame('fl', 248, 120, 0)}`,
  draw(q, s, L, F, dt) {
    P_.lev(q('rvw'), 136, 192, 0.16 + s.L * 0.7 * 0.96 ); const top = 1 - clamp(s.L / 0.5);
    P_.fuel(q('fuel'), 6, 7, top, s.Tf, Math.min(s.Tf, 1100), s.melt); q('slump').setAttribute('rx', s.rpv ? 24 * Math.sqrt(s.melt) : 6); q('floor').setAttribute('rx', s.rpv ? 0 : 44 * Math.sqrt(s.melt));
    P_.bub(q('b1'), s.L > 0.03 ? (s.trip ? 0.35 : 0.9 - 0.4 * L.recirc / 100 * 0.6) : 0, dt, 328 - 192 * (0.16 + s.L * 0.67));
    q('rods').setAttribute('transform', `translate(0 ${-(1 - L.rods / 100) * 74})`);
    P_.lev(q('icw'), 88, 36, s.icw); P_.flow(q('icp'), L.ic && s.icw > 0.01 && s.trip ? 0.7 : 0, dt); P_.flow(q('rvp'), s.trip && (L.relief || (s.black && s.p > 71)) && s.rpv ? 0.8 : 0, dt); P_.flow(q('ventp'), L.vent ? 0.9 : 0, dt); P_.flow(q('inj'), L.inject > 0 && s.inj > 0 ? 0.8 : 0, dt);
    P_.flow(q('st'), s.trip ? 0 : s.n, dt); P_.flow(q('rt'), s.trip ? (s.grid || s.edg ? 0.15 : 0) : s.n, dt);
    P_.show(q('truck'), L.inject > 0);
    q('gen').setAttribute('transform', F.high ? 'translate(0 -232)' : ''); q('gen').setAttribute('class', s.edg ? (s.grid ? 'idle' : 'on') : 'dead');
    q('gent').textContent = F.high ? 'Generators on the roof level' : s.edg ? (s.grid ? 'Generators and batteries' : 'Generators running') : 'Flooded';
    // Sea and wave, 7 px per metre, mean sea level at y = 442
    const tw = s.seaW ? (s.t - s.tw) / 60 : -1, up = tw >= 0 ? Math.max(0, 1 - tw / 50) : 0, y = 442 - 7 * (L.wave * up), past = up > 0.1 && L.wave > Math.max(L.wall, 10);
    q('sea').setAttribute('d', past ? `M400 372V${372 - 4}Q500 ${y - 6} 606 ${y}T820 ${y}V480H590V372Z` : `M606 ${y}Q660 ${y - 7} 713 ${y}T820 ${y}V480H590V${Math.max(y, 372)}Z`);
    q('wall').setAttribute('y', 442 - 7 * L.wall); q('wall').setAttribute('height', 38 + 7 * L.wall);
    const wt = q('wavet'); wt.textContent = up > 0.05 ? `${L.wave} m wave` : ''; wt.setAttribute('y', Math.min(y - 16, 350));
    q('gas').style.opacity = s.boom ? 0 : clamp(s.bh2) * 0.8; q('gast').textContent = !s.boom && s.bh2 > 0.15 ? 'Hydrogen' : '';
    q('roof').style.opacity = s.boom ? 0.15 : 1; P_.flick(q('fl'), s.boom && s.t - s.tb < 5400, 1.7, 248, 150);
  },
};

PLANTS.pile = {
  svg: () => `
  <rect x="0" y="420" width="820" height="60" class="ground"/>
  <path d="M610 420L622 120H698L710 420Z" class="mass"/><rect x="600" y="62" width="120" height="60" rx="4" class="mass"/><g id="filt"><rect x="608" y="82" width="104" height="22" class="filter"/></g>${txt(590, 100, 'Filters', 'end', 'live" id="filtt')}
  <g id="smoke">${[0, 1, 2, 3, 4, 5].map(i => `<ellipse cx="${660 + i * 22}" cy="${48 - i * 6}" rx="${22 + i * 7}" ry="${10 + i * 2}" class="cloud"/>`).join('')}</g>
  <path d="M176 150H540V400H176Z" class="hall solid"/>
  <path d="M20 330H100V400H20Z" class="mass"/><circle cx="60" cy="365" r="26" class="pump"/><path id="imp" d="M60 343V387M38 365H82" class="blade"/>${txt(60, 318, 'Fans')}
  ${pipe('in', 'M100 365H206V280H232')}${pipe('out', 'M484 280H520V376H660V130', 'warm')}
  <rect id="damp" x="136" y="350" width="8" height="30" class="wall"/>
  <rect x="234" y="170" width="250" height="220" class="graphite"/>${cells('fuel', 16, 12, 238, 174, 242, 212, 3)}
  <g id="tc">${[[1, 2], [1, 10], [4, 6], [6, 1], [6, 12], [10, 4], [10, 10], [2, 14]].map(([r, c]) => `<circle cx="${238 + (c + .5) * 15.12}" cy="${174 + (r + .5) * 17.67}" r="4.5" class="tc"/>`).join('')}</g>
  <g id="rods">${[0, 1, 2, 3].map(i => `<rect x="${268 + i * 56}" y="-20" width="7" height="190" class="rod"/>`).join('')}</g>
  <g id="hose"><path d="M150 230H236M150 262H236M150 294H236" class="flow cool thin" id="hosep"/></g>${txt(150, 218, '', 'middle', 'live" id="hoset')}
  ${txt(359, 412, 'Graphite and uranium')}<circle cx="560" cy="446" r="4.5" class="tc"/>${txt(572, 451, 'Thermocouples', 'start')}${txt(660, 412, 'Chimney', 'middle')}`,
  draw(q, s, L, F, dt) {
    const f = s.fire, R2 = 1.2 + 26 * f; [...q('fuel').children].forEach((c, i) => { const r = Math.floor(i / 16), x = i % 16, d = (r - 7.6) ** 2 * 0.9 + ((x - 8.5) ** 2) * 0.35; const g = Math.exp(-d / (s.lit ? R2 : 3)); const base = s.T * (1 - 0.18 * Math.abs(x - 6) / 8); c.setAttribute('fill', hot(base + (s.Th - base) * g)); });
    const open = L.damper ? 1 : 0, a = L.fans / 100 * open; P_.flow(q('in'), a, dt); P_.flow(q('out'), a || (s.T > 60 ? 0.12 * open : 0), dt); phase.imp = (phase.imp || 0) + (calm ? 0 : a * 420 * dt); q('imp').setAttribute('transform', `rotate(${phase.imp} 60 365)`);
    q('damp').setAttribute('transform', open ? 'rotate(90 140 365)' : ''); q('rods').setAttribute('transform', `translate(0 ${190 * (1 - Math.min(1, Math.sqrt(L.rods / 100)))})`);
    P_.show(q('hose'), L.water); P_.flow(q('hosep'), L.water ? 0.8 : 0, dt); q('hoset').textContent = L.water ? 'Fire hoses' : '';
    P_.show(q('filt'), !F.nofilter); q('filtt').textContent = F.nofilter ? 'No filters' : 'Filters';
    const sm = f > 0.02 ? clamp(0.2 + f * 1.4) * (open ? 1 : 0.15) : 0.1 * a; q('smoke').style.opacity = F.nofilter ? sm : sm * 0.6; q('smoke').setAttribute('class', F.nofilter && f > 0.02 ? 'dirty' : '');
  },
};

PLANTS.sl1 = {
  svg: () => `
  <path d="M170 450V50C170 8 590 8 590 50V450Z" class="hall"/><rect x="0" y="450" width="820" height="30" class="ground"/>
  <path d="M176 196H322M438 196H584" class="floorl"/>${txt(182, 186, 'Operating floor', 'start', 'dim')}<path d="M176 198H318V448H176ZM442 198H584V448H442Z" class="gravel"/>
  ${txt(247, 330, 'Gravel shield', 'middle', 'dim')}
  <g id="ves"><path d="M326 214C326 196 434 196 434 214V410C434 442 326 442 326 410Z" class="vessel"/><clipPath id="rv"><path d="M333 214C333 204 427 204 427 214V408C427 434 333 434 333 408Z"/></clipPath>
  <g clip-path="url(#rv)"><rect x="333" y="200" width="94" height="236" class="vapor"/><rect id="rvw" x="333" y="244" width="94" height="194" class="water"/></g>
  ${cells('fuel', 8, 6, 342, 320, 76, 88)}${bubbles('b1', 18, 342, 410, 76, 170)}
  <rect x="352" y="150" width="6" height="256" class="rod dimrod"/><rect x="402" y="150" width="6" height="256" class="rod dimrod"/>
  <g id="rod"><rect x="376" y="96" width="8" height="222" class="link2"/><rect x="371" y="318" width="18" height="88" class="rod"/></g>
  <rect x="320" y="198" width="120" height="14" rx="3" class="lid"/></g>
  <g class="ruler"><path d="M640 406V318M640 406H652M640 318H652"/></g>
  <g id="scale">${[[0, '0 in, fully down'], [4, '4 in, needed for the job'], [16.7, '16.7 in, critical'], [20, '20 in, pulled that night']].map(([z, t]) => `<path d="M612 ${420 - z * 15}H630" class="tick"/>${txt(638, 425 - z * 15, t, 'start')}`).join('')}<path d="M621 420V80" class="tick"/></g><path id="ptr" d="M608 420L590 410V430Z" fill="#ff5a36"/>
  ${txt(700, 68, 'Centre rod height')}
  <rect id="flash" x="172" y="14" width="416" height="436" fill="#eafcff" opacity="0"/>`,
  draw(q, s, L, F, dt) {
    q('ptr').setAttribute('transform', `translate(0 ${-s.z * 15})`); q('rod').setAttribute('transform', `translate(0 ${-s.z * 88 / 28})`);
    q('ves').setAttribute('transform', `translate(0 ${-Math.min(s.jump * 52, 150)})`);
    const P = s.n > 1e-3 ? clamp(Math.log10(s.n * 1e3) / 7) : 0; [...q('fuel').children].forEach(c => c.setAttribute('fill', hot(s.gone ? 2300 : 60 + s.E * 14 + P * 500)));
    P_.bub(q('b1'), s.gone ? 1 : clamp(s.E / 22), dt, 248); q('flash').setAttribute('opacity', s.gone && s.t - s.tg < 0.02 ? 0.55 : 0);
  },
};
