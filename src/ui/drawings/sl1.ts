// SL-1 cutaway. Ported from v1 plants.js.
import { clamp } from '../../sim/physics';
import type { Sl1State } from '../../sim/plants/sl1';
import { P, bubbles, cells, hot, kids, txt, type Drawing } from './kit';

const sl1: Drawing<Sl1State> = {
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
  <g id="scale">${([[0, '0 in, fully down'], [4, '4 in, needed for the job'], [16.7, '16.7 in, critical'], [20, '20 in, pulled that night']] as const).map(([z, t]) => `<path d="M612 ${420 - z * 15}H630" class="tick"/>${txt(638, 425 - z * 15, t, 'start')}`).join('')}<path d="M621 420V80" class="tick"/></g><path id="ptr" d="M608 420L590 410V430Z" fill="#ff5a36"/>
  ${txt(700, 68, 'Centre rod height')}
  <rect id="flash" x="172" y="14" width="416" height="436" fill="#eafcff" opacity="0"/>`,
  draw(q, s, L, F, dt, ph) {
    q('ptr').setAttribute('transform', `translate(0 ${-s.z * 15})`); q('rod').setAttribute('transform', `translate(0 ${-s.z * 88 / 28})`);
    q('ves').setAttribute('transform', `translate(0 ${-Math.min(s.jump * 52, 150)})`);
    const p = s.n > 1e-3 ? clamp(Math.log10(s.n * 1e3) / 7) : 0; kids(q('fuel')).forEach(c => c.setAttribute('fill', hot(s.gone ? 2300 : 60 + s.E * 14 + p * 500)));
    P.bub(q('b1'), s.gone ? 1 : clamp(s.E / 22), dt, ph, 248); q('flash').setAttribute('opacity', String(s.gone && s.t - s.tg! < 0.02 ? 0.55 : 0));
  },
};
export default sl1;
