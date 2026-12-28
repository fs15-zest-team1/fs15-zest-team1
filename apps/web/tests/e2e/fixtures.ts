import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { test as base } from '@playwright/test';
import { apiEnv, apiURL } from './env';

export type Account = {
  userId: string;
  refreshToken: string;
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
        // API가 소셜 로그인 뒤에 심는 것과 같은 쿠키를 넣는다.
        await context.addCookies([
          {
            name: 'zest_rt',
            value: account.refreshToken,
            domain: new URL(apiURL).hostname,
            path: '/auth',
            httpOnly: true,
            sameSite: 'Lax',
          },
        ]);
        await provide(account);
      } finally {
        runFixture('remove', account.userId);
      }
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
