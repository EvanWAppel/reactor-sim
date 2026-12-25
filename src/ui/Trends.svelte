<script lang="ts" module>
  import { clamp } from '../sim/physics';
  import type { Trend } from '../sim/types';
  /** Plot y for a value in the 400×58 trend box: linear, or logarithmic when t.log is set. */
  export function ty(t: Trend<never>, v: number) {
    const f = t.log ? (Math.log10(Math.max(v, t.min)) - Math.log10(t.min)) / (Math.log10(t.max) - Math.log10(t.min)) : (v - t.min) / (t.max - t.min);
    return (55 - 52 * clamp(f)).toFixed(1);
  }
</script>

<script lang="ts">
  import type { Sim } from './sim.svelte';

  let { sim }: { sim: Sim } = $props();
  const r = $derived(sim.run.r);
  const lines = $derived.by(() => {
    void sim.v;
    const { s, L, hist: h } = sim.run, t0 = h[0][0], span = Math.max(s.t - t0, 1e-6);
    return r.trends.map((t, i) => ({
      d: 'M' + h.map(p => `${((p[0] - t0) / span * 400).toFixed(1)} ${ty(t, p[i + 1])}`).join('L'),
      value: sim.blind ? 'Hidden' : t.fmt(t.f(s, L)),
    }));
  });
</script>

<div id="trends">
  {#each r.trends as t, i (i)}
    <div class="tr"><div><span>{t.label}</span><b id="tv{i}">{lines[i].value}</b></div><svg viewBox="0 0 400 58" preserveAspectRatio="none" aria-hidden="true">{#if t.mark != null}<line x1="0" x2="400" y1={ty(t, t.mark)} y2={ty(t, t.mark)}/>{/if}<path id="tp{i}" d={lines[i].d} style:opacity={sim.blind ? 0 : 1}/></svg>{#if t.markLabel}<em>Dashed line: {t.markLabel}, {t.fmt(t.mark!)}</em>{/if}</div>
  {/each}
</div>
