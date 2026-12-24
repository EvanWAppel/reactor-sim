# BLOCKED — what I need from Evan

- [ ] 🔴 **Connect the repo to Cloudflare Pages (T-L02).** Do this after the launch PR (`g0-scaffold`) merges, so the first production build already has `_headers`. At https://dash.cloudflare.com go to **Workers & Pages → Create application → Pages → Import an existing Git repository**. Authorize the Cloudflare GitHub app for **only** `EvanWAppel/reactor-sim`, then set:
  - Project name: `reactor-sim`
  - Production branch: `main`
  - Framework preset: **None**
  - Build command: *(leave empty)*
  - Build output directory: `site`

  Then **Save and Deploy**. It's safe: there are no env vars or secrets, it's a static site. From then on, every merge to `main` goes live and PRs get preview URLs. Tell me the `*.pages.dev` URL it shows and I'll curl-verify it.
- [ ] 🔴 **Add the custom domain (T-L03).** In the new Pages project open **Custom domains → Set up a custom domain**, enter `reactor-sim.evanappel.me`, then **Continue → Activate domain**. The evanappel.me zone is on this same Cloudflare account, so Pages creates the CNAME itself. The certificate takes a few minutes. Tell me when it says Active.
