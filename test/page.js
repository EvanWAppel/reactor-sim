// Boots the whole page (all five scripts, app.js included) against a minimal stub DOM.
// Strict where it matters: getElementById returns null for ids that are neither in
// index.html nor in HTML the app has written, so a missing element throws as it would live.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SITE = new URL('../site/', import.meta.url);
const FILES = ['models.js', 'content.js', 'plants.js', 'engine.js', 'app.js'];
const idsIn = html => [...html.matchAll(/\bid="([\w-]+)"/g)].map(m => m[1]);

export function loadPage({ hash = '', stored = null } = {}) {
  const els = new Map(), listeners = { document: {}, window: {} }, frames = [], store = new Map();
  if (stored) store.set('reactor-sim', JSON.stringify(stored));
  const byId = id => els.get(id) ?? null;
  const register = html => { for (const id of idsIn(html)) if (!els.has(id)) els.set(id, new El(id)); };

  class El {
    constructor(id = '', tag = 'div') { Object.assign(this, { id, tag, dataset: {}, style: {}, children: [], checked: false, hidden: false, disabled: false, textContent: '', value: '', attrs: {}, html: '' }); }
    set innerHTML(h) { this.html = String(h); register(this.html); }
    get innerHTML() { return this.html; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    removeAttribute(k) { delete this.attrs[k]; }
    querySelector(sel) { const id = sel.replace(/^#/, ''); return this.html.includes(`id="${id}"`) ? byId(id) : null; }
    querySelectorAll() { return []; }
    replaceChildren(...c) { this.children = c; }
    append(...c) { this.children.push(...c); }
    closest() { return null; }
    scrollIntoView() {}
  }

  const html = readFileSync(new URL('index.html', SITE), 'utf8');
  register(html);
  const on = (where) => (type, fn) => (listeners[where][type] ??= []).push(fn);
  const document = {
    hidden: false,
    getElementById: byId,
    querySelectorAll: () => [],
    createElement: tag => new El('', tag),
    addEventListener: on('document'),
  };
  const ctx = vm.createContext({
    console, performance, document, innerWidth: 1280,
    location: { hash },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
    requestAnimationFrame: fn => frames.push(fn),
    addEventListener: on('window'),
  });
  ctx.window = ctx;
  for (const f of FILES) vm.runInContext(readFileSync(new URL(f, SITE), 'utf8'), ctx, { filename: f });

  const sim = ctx.__sim;
  let now = performance.now();
  return {
    sim, byId, store,
    get run() { return sim.run; },
    // Run n animation frames, 16 ms apart, exactly as the browser would call them.
    frames(n) { for (let i = 0; i < n; i++) { now += 16; const fn = frames.shift(); if (!fn) throw new Error('page stopped requesting frames'); fn(now); } },
    // Fire a document event at a stand-in target, the way app.js's delegated handlers see it.
    fire(type, target) { for (const fn of listeners.document[type] ?? []) fn({ target }); },
    button(dataset, id = '') { const b = { id, dataset, textContent: '' }; return { closest: () => b, dataset }; },
    input(dataset, value, checked = false, id = '') { return { id, dataset, value: String(value), checked }; },
    hashTo(h) { ctx.location.hash = h; for (const fn of listeners.window.hashchange ?? []) fn(); },
  };
}
