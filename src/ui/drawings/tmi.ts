// Three Mile Island 2 cutaway. Ported from v1 plants.js.
import { clamp } from '../../sim/physics';
import type { TmiState } from '../../sim/plants/tmi';
import { P, bubbles, calm, cells, pipe, set, txt, type Drawing } from './kit';

const tmi: Drawing<TmiState> = {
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
  draw(q, s, L, F, dt, ph) {
    P.lev(q('rvw'), 170, 250, L.pumps > 5 && s.trip ? 1 : 0.08 + 0.18 + 0.44 * s.cov + 0.3 * clamp((s.M - 0.63) / 0.35)); q('rvw').style.opacity = String(L.pumps > 5 ? 0.35 + 0.65 * clamp((s.M - 0.2) / 0.7) : 1);
    P.fuel(q('fuel'), 8, 8, 1 - s.cov, s.Tf, s.Tf, s.melt); set(q('slump'), 'rx', 44 * Math.sqrt(s.melt));
    q('rods').setAttribute('transform', `translate(0 ${s.trip ? 100 : 100 - L.rods})`);
    P.bub(q('b1'), s.boil ? 0.9 : 0, dt, ph); P.lev(q('pzw'), 92, 102, s.lvl / 100); P.lev(q('sgw'), 126, 200, 0.12 + s.sg * 0.7);
    P.bub(q('b2'), s.sg > 0.02 ? clamp(s.gone * 2) : 0, dt, ph);
    const lk = s.leak > 0 ? 0.9 : 0; P.flow(q('leakp'), lk, dt, ph);
    q('porv').setAttribute('class', s.porv ? 'bad' : 'ok'); q('blk').setAttribute('class', L.block ? 'ok' : 'shut');
    q('porvt').textContent = s.stuck === 2 ? 'Relief valve, stuck open' : s.porv ? 'Relief valve, open' : 'Relief valve';
    const f = L.pumps / 100; P.flow(q('hot'), f, dt, ph); P.flow(q('cold'), f, dt, ph); P.flow(q('steam'), s.trip ? s.gone * 3 : s.gone, dt, ph); P.flow(q('feedp'), L.feed / 100, dt, ph); P.flow(q('hpip'), L.hpi / 100, dt, ph);
    ph.imp = (ph.imp || 0) + (calm ? 0 : f * 400 * dt); q('imp').setAttribute('transform', `rotate(${ph.imp} 250 396)`); q('plume').style.opacity = String(s.trip ? 0.12 : 0.85);
  },
};
export default tmi;
