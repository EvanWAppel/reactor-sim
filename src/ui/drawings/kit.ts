// Cutaway-drawing helpers. Ported from v1 plants.js. Each plant has svg() for the fixed parts and
// draw(q, s, L, F, dt, ph) to move the live ones. Colours come from CSS classes so both themes
// share one night-lit stage. Temporary: G8 redraws every plant in the v2 style.
import { clamp } from '../../sim/physics';
import type { BaseState, Fixes, Levers } from '../../sim/types';

/** Finds a live element in the mounted drawing by id. */
export type Q = (id: string) => SVGElement;
/** Animation phases (dash offsets, bubble rise, impeller angle) by element id. Reset when a plant opens. */
export type Phase = Record<string, number>;

export interface Drawing<S extends BaseState = BaseState> {
  svg(): string;
  draw(q: Q, s: S, L: Levers, F: Fixes, dt: number, ph: Phase): void;
}

const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const HEAT: [number, number[]][] = [[20, [92, 116, 112]], [350, [120, 118, 104]], [900, [178, 92, 62]], [1300, [236, 98, 40]], [1900, [255, 176, 58]], [2700, [255, 246, 214]]];
/** Glow colour for a temperature in °C. */
export function hot(T: number) { let i = 0; while (i < HEAT.length - 2 && T > HEAT[i + 1][0]) i++; const [a, b] = [HEAT[i], HEAT[i + 1]]; return `rgb(${mix(a[1], b[1], clamp((T - a[0]) / (b[0] - a[0]))).join()})`; }
export const txt = (x: number, y: number, s: string, a = 'middle', c = '') => `<text x="${x}" y="${y}" text-anchor="${a}" class="${c}">${s}</text>`;
export const pipe = (id: string, d: string, c = 'cool') => `<path d="${d}" class="pipe"/><path d="${d}" class="flow ${c}" id="${id}"/>`;
export const bubbles = (id: string, n: number, x: number, y: number, w: number, h: number) => `<g id="${id}">` + Array.from({ length: n }, (_, i) => `<circle r="${3 + i % 4}" cx="${x + (i * 37 % 100) / 100 * w}" data-y="${y}" data-h="${h}" data-o="${(i * 61 % 100) / 100}" class="bub"/>`).join('') + '</g>';
export const cells = (id: string, cols: number, rows: number, x: number, y: number, w: number, h: number, g = 2) => { let o = `<g id="${id}">`; const cw = w / cols, ch = h / rows; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) o += `<rect x="${(x + c * cw + g / 2).toFixed(1)}" y="${(y + r * ch + g / 2).toFixed(1)}" width="${(cw - g).toFixed(1)}" height="${(ch - g).toFixed(1)}"/>`; return o + '</g>'; };
export const flame = (id: string, x: number, y: number, k: number) => `<g id="${id}" transform="translate(${x} ${y}) scale(${k})" visibility="hidden"><path d="M0 0C-34-8-40-46-18-70C-20-48-8-44-6-52C-10-84 8-100 18-118C16-88 44-66 38-32C36-12 20 0 0 0Z" fill="#e8481f"/><path d="M2-2C-16-8-20-30-6-46C-6-34 4-34 6-44C22-30 24-6 2-2Z" fill="#ffd257"/></g>`;

export const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const kids = (el: Element) => [...el.children] as SVGElement[];
// The v1 code writes numbers straight into attributes and styles; the DOM stringifies them.
const set = (el: Element, k: string, v: number | string) => el.setAttribute(k, String(v));

export const P = {
  flow(el: SVGElement, v: number, dt: number, ph: Phase) { el.style.opacity = String(v > 0.004 ? 1 : 0.12); if (calm) return; ph[el.id] = ((ph[el.id] || 0) - Math.min(v, 1.4) * 90 * dt) % 240; el.style.strokeDashoffset = String(ph[el.id]); },
  bub(g: SVGElement, v: number, dt: number, ph: Phase, top?: number) { ph[g.id] = (ph[g.id] || 0) + (calm ? 0 : dt * 0.5); const n = g.children.length; kids(g).forEach((c, i) => { const u = (ph[g.id] * (0.7 + i % 3 * 0.25) + +c.dataset.o!) % 1, y = +c.dataset.y! - u * +c.dataset.h!; set(c, 'cy', y); c.style.opacity = String(i < v * n && (top == null || y > top) ? 0.8 : 0); }); },
  show(el: SVGElement, on: unknown) { el.setAttribute('visibility', on ? 'visible' : 'hidden'); },
  lev(el: SVGElement, y0: number, h: number, f: number) { const v = Math.max(0, h * clamp(f)); set(el, 'y', y0 + h - v); set(el, 'height', v); },
  fuel(g: SVGElement, cols: number, rows: number, bareFrom: number, T: number, Tw: number, melt: number) { kids(g).forEach((c, i) => { const r = Math.floor(i / cols), v = (r + 0.5) / rows; const mid = 1 - Math.abs(i % cols - (cols - 1) / 2) / cols; c.setAttribute('fill', hot(v < bareFrom ? T * (0.72 + 0.28 * mid) : Math.min(T, Tw * (0.75 + 0.35 * mid)))); c.style.opacity = String(v < bareFrom && melt > (r * 0.6 + (1 - mid) * 6) / rows + 0.02 ? 0.08 : 1); }); },
  flick(el: SVGElement, on: unknown, k: number, x: number, y: number) { P.show(el, on); if (on) { const j = calm ? 1 : 1 + 0.07 * Math.sin(performance.now() / 70); el.setAttribute('transform', `translate(${x} ${y}) scale(${k} ${k * j})`); } },
};
export { kids, set };
