import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL: 'http://127.0.0.1:4379',
    channel: process.env.PLAYWRIGHT_CHANNEL,
    reducedMotion: 'reduce',
    colorScheme: 'light',
  },
  webServer: {
    command: 'node scripts/preview.mjs --host 127.0.0.1 --port 4379',
    url: 'http://127.0.0.1:4379',
    reuseExistingServer: false,
  },
});
