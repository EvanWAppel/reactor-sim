<script lang="ts">
  import type { Sim } from './sim.svelte';

  let { sim }: { sim: Sim } = $props();
</script>

<ul id="log">
  {#each sim.logRows as e, i (i)}<li class={e.kind}>{#if e.time != null}<b>{e.time}</b>{/if}{e.text}</li>{/each}
</ul>
