import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/browser', workers: 6, fullyParallel: true, timeout: 90_000, reporter: 'line', outputDir: 'test-results',
  use: { channel: 'msedge', viewport: { width: 768, height: 432 }, launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } },
});
