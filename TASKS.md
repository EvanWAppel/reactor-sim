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
