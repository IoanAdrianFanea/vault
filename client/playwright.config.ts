/*
Playwright config for the browser tests in e2e/. They run the built app (see
e2e/start-server.ts) in Chromium, one test at a time, because they share one
database. Run `npm run build` in the repo root first.
*/

import { defineConfig, devices } from '@playwright/test';

const PORT = '4173';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node e2e/start-server.ts',
    url: `http://localhost:${PORT}/api/health`,
    env: { PORT },
    reuseExistingServer: false,
  },
});
