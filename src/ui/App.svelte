<script lang="ts">
  // The whole page. Layout and ids follow v1 index.html so app.css applies unchanged.
  import { onMount } from 'svelte';
  import { PLANTS, PLANT_IDS } from '../sim/index';
  import { byHash, type Sim } from './sim.svelte';
  import Stage from './Stage.svelte';
  import Gauges from './Gauges.svelte';
  import Controls from './Controls.svelte';
  import Trends from './Trends.svelte';
  import Balance from './Balance.svelte';
  import EventLog from './EventLog.svelte';
  import Story from './Story.svelte';
  import Patterns from './Patterns.svelte';

  let { sim }: { sim: Sim } = $props();
  const r = $derived(sim.run.r);
  const modes = $derived([['normal', 'Normal operation'], ['replay', r.replay], ['key', r.key.label]] as const);

  onMount(() => {
    sim.boot(location.hash);
    let last = performance.now(), raf = 0;
    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      sim.frame(dt, document.hidden);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const onHash = () => { const k = byHash(location.hash); if (k && k !== sim.id) sim.open(k); };
    addEventListener('hashchange', onHash);
    return () => { cancelAnimationFrame(raf); removeEventListener('hashchange', onHash); };
  });
</script>

<header class="band"><h1>Reactor accident simulator</h1><p>Run five reactors as they were meant to run. Then replay how each one failed, take over the controls, and see which design change would have saved it.</p></header>
<div class="band scroll"><nav id="tabs" aria-label="Reactors">
  {#each PLANT_IDS.map(k => [k, PLANTS[k].content] as const) as [k, c] (k)}<a href="#{c.slug}" data-k={k} aria-current={k === sim.id ? 'page' : undefined}>{c.tab}<span>{c.kind}, {c.year}</span></a>{/each}
</nav></div>
<main>
<section id="sim" class="band" aria-label="Simulator">
  <div class="bar" id="modes">
    {#each modes as [m, label] (m)}
      <button data-m={m} aria-pressed={sim.started === m} onclick={() => sim.mode(m)}>{label}</button>
    {/each}
  </div>
  <div class="grid">
    <div class="box">
      <Stage {sim} />
      <Gauges {sim} />
      <label class="fix"><input type="checkbox" id="blind" checked={sim.blind} onchange={e => sim.setBlind(e.currentTarget.checked)}><span><b>Hide the truth</b><small>Show only what the operators could see</small></span></label>
    </div>
    <Controls {sim} />
  </div>
  <div class="low">
    <div class="box sec"><h3>Over time</h3><Trends {sim} /></div>
    <Balance {sim} />
    <div class="box sec" style="align-content:start"><h3>Event log</h3><EventLog {sim} /></div>
  </div>
</section>
<Story {r} />
</main>
<Patterns />
