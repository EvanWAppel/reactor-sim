// Mounts the real App in jsdom with a hand-cranked animation clock, so tests run frames
// exactly as the browser would call them. Strict: a page that stops requesting frames fails.
import { render } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import App from '../src/ui/App.svelte';
import { Sim } from '../src/ui/sim.svelte';

export function loadPage({ hash = '', stored = null as unknown } = {}) {
  localStorage.clear();
  if (stored) localStorage.setItem('reactor-sim', JSON.stringify(stored));
  history.replaceState(null, '', '/' + hash);
  const frames: FrameRequestCallback[] = [];
  globalThis.requestAnimationFrame = fn => frames.push(fn);
  const sim = new Sim();
  const { container, unmount } = render(App, { props: { sim } });
  const $ = (sel: string) => container.querySelector<HTMLElement>(sel);
  const all = (sel: string) => [...container.querySelectorAll<HTMLElement>(sel)];
  let now = performance.now();
  return {
    sim, container, $, all, unmount,
    get run() { return sim.run; },
    byId: (id: string) => { const el = $('#' + id); if (!el) throw new Error(`no #${id} on the page`); return el; },
    // Run n animation frames, 16 ms apart.
    frames(n: number) { for (let i = 0; i < n; i++) { now += 16; const fn = frames.shift(); if (!fn) throw new Error('page stopped requesting frames'); fn(now); flushSync(); } },
    hashTo(h: string) { history.replaceState(null, '', '/' + h); window.dispatchEvent(new HashChangeEvent('hashchange')); flushSync(); },
  };
}
