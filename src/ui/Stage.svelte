<script lang="ts">
  import type { Sim } from './sim.svelte';
  import Drawing from './Drawing.svelte';

  let { sim }: { sim: Sim } = $props();
  const clock = $derived((sim.v, sim.run.kind === 'normal' ? 'Normal operation' : sim.run.clock()));
</script>

<div class="stage">
  <div class="top"><span id="clock">{clock}</span><span id="verdict" data-l={sim.verdict[0]} hidden={sim.blind}>{sim.verdict[1]}</span>
    <span class="bar"><button id="play" style="color:#e4efe6;border-color:#e4efe6;background:transparent" onclick={() => sim.play()}>{sim.playLabel}</button><button id="speed" style="color:#e4efe6;border-color:#e4efe6;background:transparent" aria-label="Change speed" onclick={() => sim.speed()}>{sim.speedLabel}</button></span></div>
  <div id="art" class="scroll"><Drawing {sim} /><div id="veil" hidden={!sim.blind}><h3>You are in the control room</h3><p>You cannot see the reactor from here. Work from the gauges.</p></div></div>
  <div id="say" aria-live="polite"><p>{sim.say}</p></div>
</div>
