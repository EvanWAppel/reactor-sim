import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// index.html is the entry. public/ is copied into dist/ untouched: during the port it holds
// the v1 classic scripts and _headers (Cloudflare reads it from the deployed assets).
export default defineConfig({
  plugins: [svelte()],
  build: { outDir: 'dist', emptyOutDir: true },
  test: {
    include: ['test/**/*.test.{js,ts}'],
    testTimeout: 30_000,
  },
});
