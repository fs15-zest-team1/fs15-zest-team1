import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3105';

export default defineConfig({
  testDir: './tests/ui',
  workers: 1,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'pnpm dev --hostname 127.0.0.1 --port 3105',
    url: `${baseURL}/ui-preview`,
    timeout: 120_000,
    reuseExistingServer: false,
  },
});
