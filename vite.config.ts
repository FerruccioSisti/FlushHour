import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  // Everything is inlined so the same bundle also works from file://
  build: { assetsInlineLimit: 100_000_000, target: 'es2020', chunkSizeWarningLimit: 5000, modulePreload: false },
  server: { port: 5173 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 300_000 },
});
