<script lang="ts">
  import { num } from '../sim/format';
  import type { Sim } from './sim.svelte';

  let { sim }: { sim: Sim } = $props();
  const r = $derived(sim.run.r);
  // New arrays every paint: the run's L and F are mutated in place.
  const L = $derived.by(() => { void sim.v; return { ...sim.run.L }; });
  const fixed = $derived.by(() => { void sim.v; return r.fixes.map(([k]) => !!sim.run.F[k]); });
  const off = $derived.by(() => { void sim.v; return r.acts.map(([k]) => sim.actDisabled(k)); });
  const digits = (step?: number) => step && step < 1 ? (step < 0.1 ? 2 : 1) : 0;

  // As in v1, a slider being dragged keeps its thumb under the pointer even when the model
  // forces the lever elsewhere; the <output> shows the forced value, and the thumb follows on release.
  let drag = $state<string | null>(null);
  const ranges: Record<string, HTMLInputElement | null> = {};
  $effect(() => {
    for (const l of r.levers) { const el = ranges[l.k]; if (el && !l.toggle && drag !== l.k) el.value = String(L[l.k]); }
  });
  // A "Try this" can force a fix back on after it is unticked. The box's checked state is
  // unchanged, so Svelte skips the write; set it from the restarted run, as v1 did.
  const fix = (k: string, el: HTMLInputElement) => { sim.fix(k, el.checked); el.checked = !!sim.run.F[k]; };
</script>

<svelte:document onpointerup={() => drag = null} />

<div class="ctl">
  <h3 class="wide">Controls</h3><div id="levers" style="display:contents">
    {#each r.levers as l (l.k)}
      {#if l.toggle}
        <div class="lev tog"><span class="lab" id="l-{l.k}">{l.label}</span><button data-t={l.k} id="i-{l.k}" aria-describedby="l-{l.k}" aria-pressed={!!L[l.k]} onclick={() => sim.toggle(l.k)}>{L[l.k] ? l.on : l.off}</button></div>
      {:else}
        <div class="lev"><label for="i-{l.k}">{l.label}<output id="o-{l.k}">{num(L[l.k], digits(l.step)) + l.unit}</output></label><input type="range" id="i-{l.k}" data-r={l.k} min={l.min} max={l.max} step={l.step || 1} bind:this={ranges[l.k]} oninput={e => { drag = l.k; sim.lever(l.k, +e.currentTarget.value); }} onchange={() => drag = null}><small>{l.hint}</small></div>
      {/if}
    {/each}
  </div>
  <div class="bar wide" id="acts">
    {#each r.acts as [k, t], i (k)}<button class="hot" data-a={k} disabled={off[i]} onclick={() => sim.act(k)}>{t}</button>{/each}
  </div>
  <div class="sec wide"><h3>Design changes</h3><small class="note">Switch one on and the current run starts again with it.</small><div id="fixes">
    {#each r.fixes as [k, a, b], i (k)}<label class="fix"><input type="checkbox" data-f={k} id="f-{k}" checked={fixed[i]} onchange={e => fix(k, e.currentTarget)}><span><b>{a}</b><small>{b}</small></span></label>{/each}
  </div></div>
</div>
