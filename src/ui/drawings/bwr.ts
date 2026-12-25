// Fukushima Daiichi 1 (BWR) cutaway. Ported from v1 plants.js.
import { clamp } from '../../sim/physics';
import type { BwrState } from '../../sim/plants/bwr';
import { P, bubbles, cells, flame, pipe, set, txt, type Drawing } from './kit';

const bwr: Drawing<BwrState> = {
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
  draw(q, s, L, F, dt, ph) {
    P.lev(q('rvw'), 136, 192, 0.16 + s.L * 0.7 * 0.96 ); const top = 1 - clamp(s.L / 0.5);
    P.fuel(q('fuel'), 6, 7, top, s.Tf, Math.min(s.Tf, 1100), s.melt); set(q('slump'), 'rx', s.rpv ? 24 * Math.sqrt(s.melt) : 6); set(q('floor'), 'rx', s.rpv ? 0 : 44 * Math.sqrt(s.melt));
    P.bub(q('b1'), s.L > 0.03 ? (s.trip ? 0.35 : 0.9 - 0.4 * L.recirc / 100 * 0.6) : 0, dt, ph, 328 - 192 * (0.16 + s.L * 0.67));
    q('rods').setAttribute('transform', `translate(0 ${-(1 - L.rods / 100) * 74})`);
    P.lev(q('icw'), 88, 36, s.icw); P.flow(q('icp'), L.ic && s.icw > 0.01 && s.trip ? 0.7 : 0, dt, ph); P.flow(q('rvp'), s.trip && (L.relief || (s.black && s.p > 71)) && s.rpv ? 0.8 : 0, dt, ph); P.flow(q('ventp'), L.vent ? 0.9 : 0, dt, ph); P.flow(q('inj'), L.inject > 0 && s.inj! > 0 ? 0.8 : 0, dt, ph);
    P.flow(q('st'), s.trip ? 0 : s.n, dt, ph); P.flow(q('rt'), s.trip ? (s.grid || s.edg ? 0.15 : 0) : s.n, dt, ph);
    P.show(q('truck'), L.inject > 0);
    q('gen').setAttribute('transform', F.high ? 'translate(0 -232)' : ''); q('gen').setAttribute('class', s.edg ? (s.grid ? 'idle' : 'on') : 'dead');
    q('gent').textContent = F.high ? 'Generators on the roof level' : s.edg ? (s.grid ? 'Generators and batteries' : 'Generators running') : 'Flooded';
    // Sea and wave, 7 px per metre, mean sea level at y = 442
    const tw = s.seaW ? (s.t - s.tw!) / 60 : -1, up = tw >= 0 ? Math.max(0, 1 - tw / 50) : 0, y = 442 - 7 * (L.wave * up), past = up > 0.1 && L.wave > Math.max(L.wall, 10);
    q('sea').setAttribute('d', past ? `M400 372V${372 - 4}Q500 ${y - 6} 606 ${y}T820 ${y}V480H590V372Z` : `M606 ${y}Q660 ${y - 7} 713 ${y}T820 ${y}V480H590V${Math.max(y, 372)}Z`);
    set(q('wall'), 'y', 442 - 7 * L.wall); set(q('wall'), 'height', 38 + 7 * L.wall);
    const wt = q('wavet'); wt.textContent = up > 0.05 ? `${L.wave} m wave` : ''; set(wt, 'y', Math.min(y - 16, 350));
    q('gas').style.opacity = String(s.boom ? 0 : clamp(s.bh2) * 0.8); q('gast').textContent = !s.boom && s.bh2 > 0.15 ? 'Hydrogen' : '';
    q('roof').style.opacity = String(s.boom ? 0.15 : 1); P.flick(q('fl'), s.boom && s.t - s.tb! < 5400, 1.7, 248, 150);
  },
};
export default bwr;
