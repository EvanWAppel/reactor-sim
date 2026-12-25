// Shared physics helpers. Ported verbatim from v1 models.js; the parity test holds them to it.

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Saturation pressure in bar for water at T °C (rough fit, good enough for teaching). */
export const psat = (T: number) => 1.06 * (Math.max(T, 100) / 100) ** 4;
/** Decay heat as a fraction of full power, t seconds after shutdown. */
export const decay = (t: number) => 0.066 * Math.max(t, 1) ** -0.2;
export const slew = (x: number, to: number, max: number) => x + clamp(to - x, -max, max);

/** Point kinetics with one delayed group. rho in dollars, G = prompt generation time / beta. */
export function kinetics(s: { n: number; C: number }, rho: number, dt: number, G: number, lam = 0.077, src = 1e-9) {
  const a = 1 + lam * dt;
  let n = (s.n + dt * lam * s.C / a + src * dt) / (1 - dt * (rho - 1) / G - dt * lam * (dt / G) / a);
  if (!(n > 0) || n > 1e6) n = Math.max(s.n * 1.2, 1e-12);
  s.C = (s.C + dt * n / G) / a;
  s.n = n;
}
