import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// index.html is the entry. public/ is copied into dist/ untouched: during the port it holds
// the v1 classic scripts and _headers (Cloudflare reads it from the deployed assets).
export default defineConfig({
  plugins: [svelte()],
  // cssMinify off: lightningcss rewrites light-dark() and media-query syntax, which changes
  // how the page renders on older browsers. Revisit once the redesign owns its CSS.
  build: { outDir: 'dist', emptyOutDir: true, cssMinify: false },
  test: {
    include: ['test/**/*.test.{js,ts}'],
    exclude: ['**/node_modules/**', '.claude/**'],
    testTimeout: 30_000,
  },
});
