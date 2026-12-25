import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { svelteTesting } from '@testing-library/svelte/vite';

// index.html is the entry; src/main.ts mounts the Svelte app. public/ is copied into dist/
// untouched: _headers (Cloudflare reads it from the deployed assets) and the favicon.
export default defineConfig({
  // svelteTesting: browser builds of Svelte under Vitest, and testing-library cleanup.
  plugins: [svelte(), svelteTesting()],
  // cssMinify off: lightningcss rewrites light-dark() and media-query syntax, which changes
  // how the page renders on older browsers. Revisit once the redesign owns its CSS (G6).
  build: { outDir: 'dist', emptyOutDir: true, cssMinify: false },
  test: {
    include: ['test/**/*.test.{js,ts}'],
    exclude: ['**/node_modules/**', '.claude/**'],
    testTimeout: 30_000,
  },
});
