import { defineConfig, devices } from '@playwright/test';

const PORT = 5013; // dedicated test port — never clashes with manual dev on 5003

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  // Lokalt delar alla workers EN Vite-dev-server med Chrome-debuginstanserna;
  // med standardvärdet (halva kärnorna) gav helkörningen 13 röda på 60 s-gränsen
  // som var gröna ensamma (kort `e2e-flaky-under-load`, 2026-11-03). CI har
  // sitt eget värde (runnerns kärnor).
  workers: process.env.CI ? undefined : 2,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['./tests/e2e/progressReporter.js']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Locally reuse the installed Chrome (no ~300MB browser download);
        // CI installs playwright's chromium build instead.
        channel: process.env.CI ? undefined : 'chrome',
      },
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // No proxy to production's /api in tests: every call is mocked or fails fast (vite.config.js).
    env: { PRODULOG_NO_API_PROXY: '1' },
  },
});
