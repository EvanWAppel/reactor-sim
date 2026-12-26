<script lang="ts">
  // The page foot: the same failures across all five plants, the principles, and sources.
  import { PLANTS, PLANT_IDS } from '../sim/index';
  import { PATTERNS, PRINCIPLES, SOURCES } from '../sim/page';
</script>

<section class="all band"><h2>Five machines, the same failures</h2><div class="scroll"><table class="stack" id="pat">
  <thead><tr><th></th>{#each PLANT_IDS as k (k)}<th>{PLANTS[k].content.tab}</th>{/each}</tr></thead>
  <tbody>{#each PATTERNS as row, i (i)}<tr>{#each row as c, j (j)}<td data-l={j ? PLANTS[PLANT_IDS[j - 1]].content.tab : undefined}>{c}</td>{/each}</tr>{/each}</tbody>
</table></div>
<h2>What to carry into your own designs</h2><div class="three" id="prin">{#each PRINCIPLES as [a, b], i (i)}<div><h3>{a}</h3><p>{b}</p></div>{/each}</div></section>
<footer class="band"><div><h3>How far to trust the models</h3><p>These are small teaching models, tuned so that each replay follows the published timeline. Directions, causes and rough timing are sound. Exact values are not, and some clock times inside the Windscale and Three Mile Island replays are approximate. In the SL-1 model the centre rod stands in for all five rods during normal running. Do not use any of this for engineering.</p></div>
<div><h3>Sources</h3><ul id="src">{#each SOURCES as [a, b], i (i)}<li><a href={b}>{a}</a></li>{/each}</ul></div></footer>
