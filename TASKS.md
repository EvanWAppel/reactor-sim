# TASKS — reactor-sim

`[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked.

Target: live at reactor-sim.evanappel.me by Sun 2026-12-27. See PRD.md.

## G0 — Scaffold (linear)

- [x] **T-S01** `package.json` (dev deps: eslint), ESLint flat config, `.prekconfig`/`.pre-commit-config.yaml` (eslint, node --test, hygiene hooks).
- [x] **T-S02** Test harness: `test/sim.js` loads `site/*.js` into one vm context in page order, and exposes `loadSim()`, `play(id, kind, opts)` and `clockAt()`. Smoke test: every plant loads.

## G1 — Characterization tests (parallel: 5 independent files, same-tree partition)

One file per plant, `test/<id>.test.js`. Each pins: the normal run is stable and finite, the replay produces the accident, each `tries[i]` outcome matches its text, the take-over point is reachable, and there are no NaN/out-of-range values.

- [x] **T-C01** TMI
- [x] **T-C02** Chernobyl
- [x] **T-C03** Fukushima
- [x] **T-C04** Windscale
- [x] **T-C05** SL-1

Any test that reveals behavior which looks historically wrong → **escalate to Evan**. Don't "fix" the physics.

## G2 — Hardening (linear)

- [x] **T-H01** Lint clean. Fix real bugs the tests or lint surfaced (each fix test-first).
- [x] **T-H02** Launch polish: favicon, meta description + Open Graph tags, `site/_headers` (security headers; cache left at the Cloudflare default).
- [x] **T-H03** Review pass (fresh-context subagent) on the G0–G2 merge to main. Evan adjudicates the high findings.
- [x] **T-H04** *(post-launch)* Smoke test that runs `app.js` against a stub DOM and calls `open()`/`paint()` for every plant and mode, so UI regressions fail the pre-commit hook (review finding #1).

## G3 — Launch (mostly Evan, see BLOCKED.md)

- [x] **T-L01** Create public repo `EvanWAppel/reactor-sim`, push, apply branch protection.
- [x] **T-L02a** `wrangler.jsonc` for Workers static assets (`site/`, no Worker script), with headers checked locally under `wrangler dev`.
- [x] **T-L02** Connect the repo as a Worker (Workers & Pages → Import repository, default deploy command). *Evan, in the dashboard.*
- [x] **T-L03** Add the custom domain `reactor-sim.evanappel.me` on the Worker (Settings → Domains & Routes). *Evan.*
- [x] **T-L04** Verify with curl (page, assets, headers). Update `project.toml` `[deploy]`/`[demo]`.

## G4 — Portfolio link

- [x] **T-P01** Add reactor-sim to evanappel.me (enki repo, its own branch + PR).

---

# v2 (see PRD "v2"). All work lands in the long-lived `v2` branch.

## G5 — Port to Vite + TypeScript + Svelte (linear)

- [x] **T-V01** Scaffold Vite + TS + Svelte 5 + Vitest + ESLint (ts, svelte) + svelte-check, with prek updated. `wrangler.jsonc` gets `build.command` and `assets.directory: ./dist`. `_headers` moves to `public/`.
- [x] **T-V02** Port `models`, `content` and `engine` to typed TS modules, behavior-identical. The 60 v1 tests are ported to Vitest first and must pass unchanged in substance.
- [~] **T-V03** Port the current UI to Svelte at visual parity (old look), so redesign and features build on a working app. Page smoke tests are ported.
- [ ] **T-V04** Check the `v2` Workers preview URL serves the port with the security headers (curl).

## G6 — Design gate (needs Evan's approval)

- [ ] **T-D01** Style tile on the preview URL: type, palette (light + dark), grid, gauges, controls, TMI fully redrawn.
- [ ] **T-D02** *Evan approves or redirects the style tile.* Blocks G8 and G9.

## G7 — Deeper physics (targets need Evan's sign-off; models fan out once targets are signed)

- [ ] **T-P09** Type design fixes per plant (a union of each plant's `content.fixes` keys instead of `Record<string, number>`), so tsc catches a misspelled `F.*` read (PR #8 review).
- [ ] **T-P10** Draft cited target figures for all five plants. *Evan verifies each against the primary source.*
- [ ] **T-P11** Chernobyl 1-D core · **T-P12** TMI pressurizer/loops/core · **T-P13** Fukushima drywell/wetwell + units 1–3 · **T-P14** Windscale per-channel · **T-P15** SL-1 voids + slug. *Five independent tasks: fan out in worktrees.*

## G8 — Redraw the remaining plants (after T-D02; fan out)

- [ ] **T-D03** Chernobyl · **T-D04** Fukushima · **T-D05** Windscale · **T-D06** SL-1

## G9 — UI features (after T-D02)

- [ ] **T-U01** Phone layout · **T-U02** Shareable run links · **T-U03** Side-by-side compare · **T-U04** Annotated timeline

## G10 — Ship v2

- [ ] **T-S10** Full suite, independent review of `main..v2`, Evan reviews the preview URL, merge `v2` → `main`, curl-verify production.

## Backlog

- [ ] New plants: Kyshtym, Saint-Laurent, Lucens, Fermi 1, Davis-Besse.
