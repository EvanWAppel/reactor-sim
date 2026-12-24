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
