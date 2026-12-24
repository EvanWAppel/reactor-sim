// Boots the whole page (all five scripts, app.js included) against a minimal stub DOM.
// Strict where it matters: getElementById returns null for ids that are neither in
// index.html nor in HTML the app has written, so a missing element throws as it would live.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SITE = new URL('../public/', import.meta.url);
const FILES = ['models.js', 'content.js', 'plants.js', 'engine.js', 'app.js'];
const camel = k => k.replace(/-(\w)/g, (_, c) => c.toUpperCase());

export function loadPage({ hash = '', stored = null } = {}) {
  const els = new Map(), listeners = { document: {}, window: {} }, frames = [], store = new Map();
  if (stored) store.set('reactor-sim', JSON.stringify(stored));
  const byId = id => els.get(id) ?? null;
  // Parse every tag in a chunk of HTML into fresh elements (flat; nesting isn't needed),
  // carrying id, tag and data-* attributes. Ids point at the newest element, as in a browser.
  const parse = html => [...html.matchAll(/<([a-z][\w-]*)\b([^>]*)>/gi)].map(([, tag, attrs]) => {
    const el = new El('', tag.toLowerCase());
    for (const [, k, v] of attrs.matchAll(/([\w-]+)="([^"]*)"/g)) {
      if (k === 'id') { el.id = v; els.set(v, el); } else if (k.startsWith('data-')) el.dataset[camel(k.slice(5))] = v;
    }
    return el;
  });
  // Every element currently in the page: the static markup plus whatever innerHTML wrote, recursively.
  const all = () => { const out = [], walk = list => { for (const e of list) { out.push(e); walk(e.kids); } }; walk(root); return out; };

  class El {
    constructor(id = '', tag = 'div') { Object.assign(this, { id, tag, dataset: {}, style: {}, children: [], kids: [], checked: false, hidden: false, disabled: false, textContent: '', value: '', attrs: {}, html: '' }); }
    set innerHTML(h) { this.html = String(h); this.kids = parse(this.html); }
    get innerHTML() { return this.html; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    removeAttribute(k) { delete this.attrs[k]; }
    querySelector(sel) { const id = sel.replace(/^#/, ''); return this.html.includes(`id="${id}"`) ? byId(id) : null; }
    querySelectorAll(sel) { throw new Error(`stub DOM: element.querySelectorAll(${sel}) not supported`); }
    replaceChildren(...c) { this.children = c; }
    append(...c) { this.children.push(...c); }
    closest() { return null; }
    scrollIntoView() {}
  }

  const root = parse(readFileSync(new URL('../index.html', import.meta.url), 'utf8'));
  // Only the selectors app.js uses; anything new fails loudly instead of silently matching nothing.
  const select = sel => {
    const data = sel.match(/^\[data-([\w-]+)\]$/);
    if (data) return all().filter(e => camel(data[1]) in e.dataset);
    const inside = sel.match(/^#([\w-]+) ([a-z]+)$/);
    if (inside) return byId(inside[1]).kids.filter(e => e.tag === inside[2]);
    throw new Error(`stub DOM: querySelectorAll(${sel}) not supported`);
  };
  const on = (where) => (type, fn) => (listeners[where][type] ??= []).push(fn);
  const document = {
    hidden: false,
    getElementById: byId,
    querySelectorAll: select,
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
    sim, byId, store, select,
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
