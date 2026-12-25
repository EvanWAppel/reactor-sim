<script lang="ts">
  import type { Sim } from './sim.svelte';

  let { sim }: { sim: Sim } = $props();
  const r = $derived(sim.run.r);
  const rows = $derived.by(() => { void sim.v; return sim.run.r.balance.rows(sim.run.s, sim.run.L); });
  // On a phone the controls sit above the drawing, so bring the run into view.
  const tryIt = (i: number) => { sim.mode(i); if (innerWidth < 861) document.getElementById('sim')?.scrollIntoView(); };
</script>

<div class="box sec" style="align-content:start"><h3 id="balt">{r.balance.title}</h3><div class="bal" id="bal">
  {#if sim.blind}<span>Hidden</span>
  {:else}
    {#each rows as [a, f, t], i (i)}<span>{a}</span><i><u style="width:{Math.min(50, Math.abs(f) * 50)}%;{f < 0 ? 'right' : 'left'}:50%;background:var(--{f < 0 ? 'good' : 'redbg'})"></u></i><span>{t}</span>{/each}
  {/if}
</div><small class="note" id="baln">{r.balance.note}</small><h3 style="margin-top:10px">Try this</h3><div class="box" id="tries">
  {#each r.tries as t, i (i)}<button data-m={i} aria-pressed={sim.started === i} style="text-align:left" onclick={() => tryIt(i)}>{t.label}</button>{/each}
</div></div>
