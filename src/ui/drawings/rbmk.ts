// Chernobyl 4 (RBMK) cutaway. Ported from v1 plants.js.
import { clamp } from '../../sim/physics';
import type { RbmkState } from '../../sim/plants/rbmk';
import { P, bubbles, calm, cells, flame, hot, kids, pipe, txt, type Drawing } from './kit';

const rbmk: Drawing<RbmkState> = {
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
  draw(q, s, L, F, dt, ph) {
    const g = kids(q('rodset'));
    g.forEach((el, i) => { const w = [1, .25, .6, .1, .15, .55, .2, .9][i]; let ins = clamp(L.rods / 46 * w, 0.0, 0.85); if (s.scram) ins = Math.max(ins, s.gone ? Math.min(s.x, 0.3) : s.x); el.setAttribute('transform', `translate(0 ${ins * 190})`); (el.children[1] as SVGElement).style.display = (el.children[2] as SVGElement).style.display = F.tips ? 'none' : ''; });
    const T = s.gone ? 2700 : 350 + 900 * s.f + 500 * clamp(s.n - 1, 0, 4); kids(q('fuel')).forEach((c, i) => c.setAttribute('fill', hot(T * (1 - Math.abs(Math.floor(i / 8) - 3.5) * 0.05))));
    q('glow').style.opacity = String(clamp(Math.log10(Math.max(s.n * 3200, 1)) / 5 - 0.25) * 0.9);
    kids(q('bs')).forEach(b => P.bub(b, s.gone ? 1 : s.v, dt, ph));
    q('tipglow').setAttribute('opacity', String(s.gone ? 0 : clamp(s.r?.tip || 0) * 0.75));
    q('lid').setAttribute('transform', s.gone ? 'rotate(-38 300 187) translate(40 -44)' : ''); P.flick(q('fl'), s.gone, 1.5, 300, 262);
    const v = s.gone ? 0 : s.flow; ['dn1', 'dn2'].forEach(k => P.flow(q(k), v, dt, ph)); ['up1', 'up2'].forEach(k => P.flow(q(k), s.gone ? 0 : s.v * 0.9, dt, ph)); P.flow(q('st'), s.test || s.gone ? 0 : s.n, dt, ph); P.flow(q('rt'), s.gone ? 0 : Math.max(0.06, s.n), dt, ph);
    ph.imp = (ph.imp || 0) + (calm ? 0 : v * 400 * dt); q('imp').setAttribute('transform', `rotate(${ph.imp} 74 330)`); q('imp2').setAttribute('transform', `rotate(${ph.imp} 530 330)`);
  },
};
export default rbmk;
