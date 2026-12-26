// Windscale Pile 1 cutaway. Ported from v1 plants.js.
import { clamp } from '../../sim/physics';
import type { PileState } from '../../sim/plants/pile';
import { P, calm, cells, hot, kids, pipe, txt, type Drawing } from './kit';

const pile: Drawing<PileState> = {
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
  draw(q, s, L, F, dt, ph) {
    const f = s.fire, R2 = 1.2 + 26 * f; kids(q('fuel')).forEach((c, i) => { const r = Math.floor(i / 16), x = i % 16, d = (r - 7.6) ** 2 * 0.9 + ((x - 8.5) ** 2) * 0.35; const g = Math.exp(-d / (s.lit ? R2 : 3)); const base = s.T * (1 - 0.18 * Math.abs(x - 6) / 8); c.setAttribute('fill', hot(base + (s.Th - base) * g)); });
    const open = L.damper ? 1 : 0, a = L.fans / 100 * open; P.flow(q('in'), a, dt, ph); P.flow(q('out'), a || (s.T > 60 ? 0.12 * open : 0), dt, ph); ph.imp = (ph.imp || 0) + (calm ? 0 : a * 420 * dt); q('imp').setAttribute('transform', `rotate(${ph.imp} 60 365)`);
    q('damp').setAttribute('transform', open ? 'rotate(90 140 365)' : ''); q('rods').setAttribute('transform', `translate(0 ${190 * (1 - Math.min(1, Math.sqrt(L.rods / 100)))})`);
    P.show(q('hose'), L.water); P.flow(q('hosep'), L.water ? 0.8 : 0, dt, ph); q('hoset').textContent = L.water ? 'Fire hoses' : '';
    P.show(q('filt'), !F.nofilter); q('filtt').textContent = F.nofilter ? 'No filters' : 'Filters';
    const sm = f > 0.02 ? clamp(0.2 + f * 1.4) * (open ? 1 : 0.15) : 0.1 * a; q('smoke').style.opacity = String(F.nofilter ? sm : sm * 0.6); q('smoke').setAttribute('class', F.nofilter && f > 0.02 ? 'dirty' : '');
  },
};
export default pile;
