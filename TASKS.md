# TASKS — reactor-sim

`[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked.

Target: live at reactor-sim.evanappel.me by Sun 2026-12-27. See PRD.md.

## G0 — Scaffold (linear)

- [ ] **T-S01** `package.json` (dev deps: eslint), ESLint flat config, `.prekconfig`/`.pre-commit-config.yaml` (eslint, node --test, hygiene hooks).
- [ ] **T-S02** Test harness: `test/helpers.js` loads `site/models.js`, `content.js`, `plants.js` (if headless-safe) and `engine.js` into one context, and exposes `runToEnd(id, kind, fixes)` plus a sampler. Smoke test: every plant loads.

## G1 — Characterization tests (parallel: 5 independent files, same-tree partition)

One file per plant, `test/<id>.test.js`. Each pins: the normal run is stable and finite, the replay produces the accident, each `tries[i]` outcome matches its text, the take-over point is reachable, and there are no NaN/out-of-range values.

- [ ] **T-C01** TMI
- [ ] **T-C02** Chernobyl
- [ ] **T-C03** Fukushima
- [ ] **T-C04** Windscale
- [ ] **T-C05** SL-1

Any test that reveals behavior which looks historically wrong → **escalate to Evan**. Don't "fix" the physics.

## G2 — Hardening (linear)

- [ ] **T-H01** Lint clean. Fix real bugs the tests or lint surfaced (each fix test-first).
- [ ] **T-H02** Launch polish: favicon, meta description + Open Graph tags, `site/_headers` (security headers, cache).
- [ ] **T-H03** Review pass (fresh-context subagent) on the G0–G2 merge to main. Evan adjudicates the high findings.

## G3 — Launch (mostly Evan, see BLOCKED.md)

- [ ] **T-L01** Create public repo `EvanWAppel/reactor-sim`, push, apply branch protection.
- [ ] **T-L02** Connect the repo to Cloudflare Pages (no build, output dir `site`). *Evan, in the dashboard.*
- [ ] **T-L03** Add the custom domain `reactor-sim.evanappel.me` in Pages. *Evan.*
- [ ] **T-L04** Verify with curl (page, assets, headers). Update `project.toml` `[deploy]`/`[demo]`.

## G4 — Portfolio link

- [ ] **T-P01** Add reactor-sim to evanappel.me (enki repo, its own branch + PR).
