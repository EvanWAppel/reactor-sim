# PRD — reactor-sim

**Status:** confirmed by Evan 2026-12-23.
**Target:** live at **https://reactor-sim.evanappel.me** by Sunday 2026-12-27.

## What it is

A browser simulator of five reactor accidents: Three Mile Island, Chernobyl, Fukushima,
Windscale and SL-1. For each plant you can run it normally, replay the accident step by
step, take over the controls at the key moment, and switch on design fixes to see whether
they would have saved it. It is a static page: vanilla JS, no build step, no backend, no
data collection.

The app already exists. It was imported from a claude.ai artifact into `site/` in commit
47b97b7. This PRD covers shipping it, not designing it.

## Scope for launch (this weekend)

**Ship as-is, plus hardening.**

1. **Regression tests.** Headless `node:test` suites that load `site/*.js` and drive `Run`
   for each plant. They pin current behavior: the normal run is stable, the replay produces
   its accident, every scripted "try" (design fix or alternate action) ends the way its
   text claims, the take-over point works, and no model state ever goes NaN or infinite.
   These are characterization tests. They cover the physics and the drawings. A smoke test also boots the whole page, `app.js` included, against a stub DOM and drives every plant, mode and control (T-H04). They lock in what the models do today, and **Evan
   adjudicates** any place where today's behavior looks historically wrong.
2. **Fix only the bugs the tests or lint surface.** No feature work, no physics retuning
   without Evan's sign-off.
3. **Launch polish:** favicon, Open Graph/description meta for link previews, and a
   `_headers` file with security headers. Caching stays at the Cloudflare default (`must-revalidate` with ETags), because the JS files are not content-hashed and must never go stale. The page keeps its current
   look.
4. **Deploy** as a Cloudflare Worker serving static assets, Git-connected to a **public** GitHub repo, with
   `reactor-sim.evanappel.me` as the custom domain.
5. **Link it from evanappel.me** (the enki repo) once the subdomain is live.

## Out of scope (post-launch backlog)

- New plants, new physics, UI redesign.
- Analytics. Nothing is collected now, and adding it would need a decision first.
- Closing the `*.workers.dev` origin URL. It stays open (DECISIONS).

## Stack and tooling

*(v1. Superseded by the v2 stack below once v2 merges.)*


- **Runtime:** static files in `site/`, served as-is. Fonts come from Google Fonts. There
  are no other external requests.
- **Tests:** `node --test`. No pytest/uv, because nothing here is Python (DECISIONS).
- **Lint:** ESLint (flat config) over `site/` and `test/`.
- **Precommit:** prek running eslint, `node --test` and the basic file-hygiene hooks.
- **Dev deps** live in `package.json`. There are no runtime deps.

## Deploy

- **Host:** Cloudflare Workers static assets, Git-connected (Workers Builds). `wrangler.jsonc`
  points the assets at `site/`, with no Worker script, so `site/_headers` applies to every
  response. A push to `main` deploys to production, and a PR gets a preview URL. **So merging
  a PR to main is the deploy approval.** This was originally Pages (see DECISIONS, 2026-12-24).
- **Build:** none. The deploy command is the default `npx wrangler deploy`.
- **Domain:** `reactor-sim.evanappel.me`, added as a custom domain on the Worker. The zone is
  already on Cloudflare, so Cloudflare creates the DNS record and certificate.
- **Origin:** `reactor-sim.<account>.workers.dev` stays reachable. That's acceptable for a
  public static site with no secrets.
- **Keys:** none. There are no paid APIs, so the personal-key guardrail doesn't apply.
- **Repo:** `EvanWAppel/reactor-sim`, public, with the standard branch protection on
  `main` (PR required, 0 approvals, dismiss stale, no force-push or delete).

## Done means

- `node --test` and `eslint` pass on main.
- `curl -I https://reactor-sim.evanappel.me` returns 200 with the expected headers, and
  every `site/` asset returns 200.
- `project.toml` `[deploy]` and `[demo]` reflect the live site.
- The evanappel.me link is merged (enki PR).
- A review pass on the main-line merge is done, and Evan has adjudicated any high findings.

---

# v2 — redesign, deeper physics, better UI

**Status:** confirmed by Evan 2026-12-24.
**Target:** no date. It ships when it meets the bar. The live site stays as it is until then.

## Goal

Make the simulator look impressive to a graphic designer, make the physics deeper, and make
the interface work better, without losing what v1 already gets right: the replays still
follow the historical record, and the page still needs no backend.

## Scope

1. **Engineering-drawing visual direction.** The page reads like a set of technical
   drawings: precise linework, a strict grid, condensed type, a restrained two-ink palette
   plus one alarm red, and gauges drawn as instrument faces. Light and dark themes both stay.
2. **All five plants redrawn** as new cutaways in that style. Every moving part in today's
   drawings (flows, levels, rods, bubbles, fire, the SL-1 vessel jump) has an equivalent.
3. **UI features:**
   - **Phone layout.** The drawing comes first, controls sit in a bottom sheet, and touch
     targets are thumb-sized.
   - **Shareable run links.** The URL encodes plant, mode and design fixes, so a link opens
     exactly that scenario.
   - **Side-by-side compare.** The historical replay and a modified run play together on one
     clock.
   - **Annotated timeline.** A scrubbable timeline under each replay marks the key events,
     and you can jump between them.
4. **Deeper physics for all five plants:**
   - **Chernobyl:** a one-dimensional core (power along its height), so the graphite-tip
     surge at the bottom emerges directly.
   - **Three Mile Island:** separate pressurizer, loops and core, so the false
     "pressurizer full" reading emerges from steam voids rather than a script.
   - **Fukushima:** drywell and wetwell, and units 1–3, so venting and the hydrogen path
     between buildings matter.
   - **Windscale:** per-channel temperatures, so the hidden hot spot is spatial.
   - **SL-1:** steam-void dynamics and the water slug.
5. **Prose** for new on-page text (timeline annotations, labels, explanations) is in the
   Professional/Instructional register of `VOICE.md`.

## Out of scope (backlog)

- New plants. Candidates: Kyshtym, Saint-Laurent, Lucens, Fermi 1, Davis-Besse.
- Analytics.

## Stack

- **Vite + TypeScript + Svelte 5.** The physics and content become typed TS modules,
  separate from the Svelte UI, so they stay testable headless.
- **Vitest** replaces node:test. The 60 v1 tests port over first and must stay green through
  the port.
- **ESLint** with typescript-eslint and eslint-plugin-svelte. `svelte-check` does the
  typechecking. prek runs all of it.
- **Deploy:** still Workers static assets. `wrangler.jsonc` gains a `build.command`
  (`npm run build`), and `assets.directory` moves to `./dist`. `_headers` moves to
  `public/` so Vite copies it into the build. The CSP stays `script-src 'self'`.

## How the physics is validated

- For each plant I draft **target figures** (event times, peaks, magnitudes), each with a
  citation from the sources the site already lists. **Evan checks each one against the
  primary source** before it becomes a test.
- The v1 timeline tests stay as guardrails. None is loosened without Evan's approval.
- If a deeper model contradicts the v1 behavior, that's escalated, not quietly fixed.

## How the design is judged

- **Style tile first.** Before the build-out, a style-tile page on the v2 branch's Workers
  preview URL shows type, palette, grid, gauges, controls and one plant (TMI) fully
  redrawn. Evan approves or redirects it. The other four plants and the full UI are built
  only after approval.

## Release

- **One long-lived `v2` branch** holds design, UI and physics together. Workers Builds gives
  it a stable preview URL. It merges to `main` once, as a whole, after the full suite, an
  independent review, and Evan's sign-off.
- Work inside v2 still lands through PRs into `v2`, each with an independent review.

## Done means

- Vitest, ESLint and svelte-check pass on `v2`.
- Every physics target Evan signed off is a passing test.
- Evan has approved the style tile, and has reviewed the finished design on the preview URL.
- All four UI features work on desktop and phone widths.
- After merging to main: the custom domain serves v2 with the same security headers.
