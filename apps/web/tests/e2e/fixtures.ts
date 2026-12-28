import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { test as base } from '@playwright/test';
import { apiEnv, apiURL } from './env';

export type Account = {
  userId: string;
  token: string;
  applications: { id: string; companyName: string }[];
};

const apiDir = path.resolve(__dirname, '../../../api');

function runFixture(...args: string[]) {
  return execFileSync(
    process.execPath,
    ['node_modules/tsx/dist/cli.mjs', 'test/web-e2e/fixture.ts', ...args],
    {
      cwd: apiDir,
      env: { ...process.env, ...apiEnv },
      encoding: 'utf8',
      // DB가 응답하지 않아도 테스트가 끝나지 않는 일이 없게 한다.
      timeout: 30_000,
    },
  );
}

/** 테스트마다 새 회원과 지원 건을 만들고, 끝나면 지운다. */
export const test = base.extend<{ account: Account }>({
  account: [
    async ({ context }, provide) => {
      const account = JSON.parse(runFixture('create')) as Account;
      try {
        // 로그인 화면이 생기기 전까지 테스트 브라우저에서만 토큰을 붙인다.
        await context.route(`${apiURL}/**`, (route) =>
          route.continue({
            headers: {
              ...route.request().headers(),
              authorization: `Bearer ${account.token}`,
            },
          }),
        );
        await provide(account);
      } finally {
        runFixture('remove', account.userId);
      }
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
