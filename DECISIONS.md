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
