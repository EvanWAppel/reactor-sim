<script lang="ts">
  // Mounts the plant's cutaway as markup, then moves its live parts after every paint.
  import { DRAWINGS } from './drawings/index';
  import type { Sim } from './sim.svelte';

  let { sim }: { sim: Sim } = $props();
  let host: HTMLDivElement;
  const markup = $derived.by(() => {
    const { r, id } = sim.run;
    return `<svg viewBox="0 0 820 480" role="img" aria-label="Cutaway drawing of the ${r.kind.toLowerCase()} at ${r.tab}">${DRAWINGS[id].svg()}</svg>`;
  });
  const q = (id: string) => {
    const el = host.querySelector<SVGElement>('#' + id);
    if (!el) throw new Error(`the ${sim.run.id} drawing has no #${id}`);
    return el;
  };
  // Runs after the DOM update, so a newly opened plant's markup is in place before it is drawn.
  $effect(() => {
    void sim.v; void markup;
    const run = sim.run;
    DRAWINGS[run.id].draw(q, run.s, run.L, run.F, sim.dt, sim.phase);
  });
</script>

<!-- eslint-disable-next-line svelte/no-at-html-tags -- the drawings' own static markup, no user input -->
<div id="draw" bind:this={host}>{@html markup}</div>
