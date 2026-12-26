<script lang="ts">
  import type { Sim } from './sim.svelte';

  let { sim }: { sim: Sim } = $props();
  const rows = $derived.by(() => { void sim.v; const run = sim.run; return run.r.gauges(run.s, run.L, run.F); });
</script>

<table class="gauges"><thead><tr><th></th><th>The control room sees</th><th id="realh" hidden={sim.blind}>What is really happening</th></tr></thead><tbody id="gauges">
  {#each rows as [a, b, c, bad], i (i)}
    <tr class={bad && !sim.blind ? 'lie' : ''}><th scope="row">{a}</th><td>{b}</td>{#if !sim.blind}<td>{c}</td>{/if}</tr>
  {/each}
</tbody></table>
