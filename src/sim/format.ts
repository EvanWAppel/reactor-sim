// Number formatting for gauges and trends. Ported verbatim from v1 content.js.

export const pct = (x: number, d = 0) => (x * 100).toFixed(d) + '%';
export const deg = (x: number) => Math.round(x).toLocaleString('en') + ' °C';
export const num = (x: number, d = 0) => (+x).toLocaleString('en', { maximumFractionDigits: d, minimumFractionDigits: d });
export const signed = (x: number) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(Math.abs(x) < 10 ? 2 : 0);
export const H = 3600;
