# DECISIONS — the Ledger

The durable *why*. One entry per decision with a **real trade-off** — what was chosen, what was rejected, and why. Append-only; newest at the bottom. The agent drafts the entry; the human confirms it.

## 2026-12-23 — Launch scope: ship as-is + harden *(confirmed by Evan 2026-12-23)*
Chose to deploy the existing artifact with characterization tests and bug fixes only. Rejected pre-launch feature work or a rework. **Why:** the weekend deadline, and the app is already complete. Tests lock in current behavior, so post-launch changes are safe.

## 2026-12-23 — Host on Cloudflare Pages, Git-connected *(confirmed by Evan 2026-12-23)*
Chose Cloudflare Pages with auto-deploy on push to `main`. Rejected Vercel (the fleet's usual static host) and wrangler direct upload. **Why:** the DNS is already on Cloudflare, so it's one vendor, and PRs get preview URLs. **Trade-off:** it's a new pattern in the fleet, and merging to main *is* deploying, so the merge is the human approval gate.

## 2026-12-23 — node:test + ESLint, no Python tooling *(confirmed by Evan 2026-12-23)*
Chose `node --test` and ESLint with prek. Rejected pytest-driving-node and a uv shell. **Why:** the project is pure JS, and Python would only be ceremony. **Trade-off:** it departs from the house pytest/ruff/ty rules in CLAUDE.md, an exception scoped to this repo.

## 2026-12-23 — Public repo, pages.dev origin left open *(confirmed by Evan 2026-12-23)*
Chose a public repo with the standard branch protection, and left `reactor-sim.pages.dev` reachable. Rejected private, and rejected redirecting the origin. **Why:** it's a portfolio piece with no secrets or keys, so an open origin costs nothing.

## 2026-12-24 — Host on Workers static assets instead of Pages *(confirmed by Evan 2026-12-24)*
Chose a Cloudflare Worker serving `site/` as static assets (a `wrangler.jsonc` with no Worker script), Git-connected through Workers Builds. This replaces the 2026-12-23 Pages decision. Rejected staying on Pages. **Why:** Cloudflare's dashboard now sends new Git imports through Workers, where its development effort goes. `_headers` works the same way (checked under `wrangler dev`), and PR previews still work. **Trade-off:** one more config file plus a wrangler dev dependency, and the origin is `*.workers.dev` instead of `*.pages.dev`.

## 2026-12-24 — v2 stack: Vite + TypeScript + Svelte 5, Vitest *(confirmed by Evan 2026-12-24)*
Chose Vite + TypeScript + Svelte 5, with Vitest. Rejected native ES modules with no build (the recommended option), React, vanilla TS, and keeping node:test. **Why:** v2 adds a lot of UI state (two linked runs, a scrubbable timeline, a mobile sheet), and types plus a component model pay for themselves at that size. Svelte compiles small and suits animated SVG. **Trade-off:** a build step returns (`wrangler.jsonc` `build.command`, output in `dist/`), more dev dependencies, and v1's "no build" simplicity is gone. Supersedes the 2026-12-23 node:test entry for v2.

## 2026-12-24 — v2 ships as one big branch *(confirmed by Evan 2026-12-24)*
Chose a single long-lived `v2` branch for design, UI and physics, merged to main once. Rejected a redesign branch with physics going to main as each plant was done (recommended), and fully incremental merges. **Why:** one coherent release, with no mixed-state site. **Trade-off:** the longest wait before anything new is live, a large final merge, and physics improvements sit unreleased until the design is done.

## 2026-12-24 — Physics validated against cited targets Evan signs off *(confirmed by Evan 2026-12-24)*
Chose agent-drafted target figures, each cited to a listed source and verified by Evan against the primary source before becoming a test. Rejected relying on v1 tests alone and recruiting an expert reviewer. **Why:** it keeps the human on the facts, and new model detail gets checked rather than just "not breaking" v1. **Trade-off:** each plant waits on Evan's verification pass.

## 2026-12-24 — Design gated on a style tile *(confirmed by Evan 2026-12-24)*
Chose a style-tile page (type, palette, grid, gauges, controls, TMI redrawn) for Evan's approval before the build-out. Rejected reference-gathering first and building straight to the end. **Why:** it's the cheapest point at which to redirect a visual direction. **Trade-off:** the other four drawings and the UI features wait for approval.

## 2026-12-25 — Port the drawings as typed TS strings, not Svelte components *(chosen by Evan 2026-12-25; entry awaiting confirmation)*
Chose to port v1 `plants.js` into typed TS modules that keep `svg()` markup strings and an imperative `draw(q, …)`, mounted by one `Drawing.svelte`. Rejected rewriting each cutaway as a reactive Svelte component. **Why:** G8 redraws every plant after the style tile, so this code is short-lived, and keeping its shape makes exact parity cheap to prove (a test holds markup and post-draw DOM to v1). **Trade-off:** the drawings stay un-idiomatic, using `{@html}` and direct DOM writes, until G8.

## 2026-12-25 — Keep the v1 scripts as a parity oracle until G7 *(chosen by Evan 2026-12-25; entry awaiting confirmation)*
Chose to move `public/*.js` (minus `app.js`) to `test/v1/`, so they no longer ship but the TS-vs-v1 parity tests keep running. Rejected deleting them in T-V03 as first planned. **Why:** parity is the strongest guard on the port and costs nothing to keep. G7 changes the physics on purpose, and that is when parity is retired. **Trade-off:** about 900 lines of legacy JS and an ESLint block stay in the repo for now.

## 2026-12-25 — Page tests on jsdom + @testing-library/svelte *(chosen by Evan 2026-12-25; entry awaiting confirmation)*
Chose jsdom and @testing-library/svelte to mount the real `App` in the page smoke tests. Rejected happy-dom (faster, patchier SVG) and logic-only tests with no new dependencies. **Why:** it's the standard Svelte/Vitest setup, and the tests click real buttons and read real DOM. **Trade-off:** two more dev dependencies and slower UI test files (each needs `// @vitest-environment jsdom`).
