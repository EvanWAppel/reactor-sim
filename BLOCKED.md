# BLOCKED — what I need from Evan

- [ ] 🔴 **Deploy the Worker (T-L02).** After the `workers-assets` PR merges, go back to the Cloudflare screen you were on (**Workers & Pages → Create application → Import a repository → `EvanWAppel/reactor-sim`**) and leave the defaults:
  - Project name: `reactor-sim`
  - Build command: *(empty)*
  - Deploy command: `npx wrangler deploy`
  - Preview command: `npx wrangler preview`
  - Enable Preview builds: on
  - Protect with Cloudflare Access: off

  Then click **Deploy**. It's safe: there are no secrets or env vars, and `wrangler.jsonc` publishes only `site/`. Send me the `*.workers.dev` URL from the deploy page and I'll curl-verify it.
- [ ] 🔴 **Add the custom domain (T-L03).** Once the deploy succeeds, open the `reactor-sim` Worker and go to **Settings → Domains & Routes → Add → Custom domain**. Enter `reactor-sim.evanappel.me` and click **Add domain**. Don't create a DNS record by hand; Cloudflare makes it. Tell me when it shows Active.
