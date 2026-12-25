<script lang="ts">
  // How the plant is meant to work, the chain of causes, and the lesson.
  import type { BaseState, Content } from '../sim/types';

  let { r }: { r: Content<BaseState> } = $props();
  const T = { design: 'Design', people: 'People', org: 'Organization' };
  const n = (k: keyof typeof T) => r.chain.filter(c => c[1] === k).length;
</script>

<section class="learn band"><h2>How it is meant to work</h2><ol class="path" id="path">{#each r.path as p, i (i)}<li>{p}</li>{/each}</ol><div class="three" id="works">{#each r.works as [a, b], i (i)}<div><h3>{a}</h3><p>{b}</p></div>{/each}</div></section>
<section class="chain band"><h2 id="ct">{`${r.tab}, ${r.year}: ${r.title.charAt(0).toLowerCase() + r.title.slice(1)}`}</h2>
  <div class="split" id="split">{#each (['design', 'org', 'people'] as const).filter(n) as k (k)}<span class={k} style="flex:{n(k)} 1 auto">{T[k]}, {n(k)} of {r.chain.length}</span>{/each}</div>
  <ol id="chain">{#each r.chain as [a, k, b], i (i)}<li><b>{a}</b><span class="tag {k}">{T[k]}</span><p>{b}</p></li>{/each}</ol><p id="cost">{r.cost}</p></section>
<section class="lesson band"><h2 id="lesson">{r.lesson}</h2><p id="lessont">{r.lessonText}</p></section>
