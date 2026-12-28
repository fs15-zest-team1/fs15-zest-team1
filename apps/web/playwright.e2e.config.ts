import { defineConfig, devices } from '@playwright/test';
import { apiEnv, apiURL, webURL } from './tests/e2e/env';

// 화면 → 실제 API → 전용 테스트 DB를 잇는 E2E. 실행 방법은 README 참고.
export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  reporter: 'list',
  // 개발 서버가 화면을 처음 컴파일하는 시간까지 고려한다.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    timezoneId: 'Asia/Seoul',
    baseURL: webURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command:
        'pnpm --filter api exec tsx test/web-e2e/prepare.ts && pnpm --filter api start',
      url: `${apiURL}/graphql`,
      env: apiEnv,
      timeout: 120_000,
      reuseExistingServer: false,
    },
    {
      command: `pnpm dev --hostname 127.0.0.1 --port ${new URL(webURL).port}`,
      url: webURL,
      env: { NEXT_PUBLIC_API_URL: apiURL },
      timeout: 120_000,
      reuseExistingServer: false,
    },
  ],
});
