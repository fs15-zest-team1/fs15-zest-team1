import {
  accessTokenFor,
  corsHeaders,
  expect,
  isMeRequest,
  test,
  type Page,
} from './test';

const unauthenticated = {
  errors: [
    { message: '로그인이 필요합니다', extensions: { code: 'UNAUTHENTICATED' } },
  ],
};
const emptyList = {
  data: { applications: [], applicationStats: { byStatus: [] } },
};

/** 순서대로 Access Token을 주고, null이면 401로 응답한다. */
async function mockRefresh(page: Page, tokens: (string | null)[]) {
  const calls: number[] = [];
  await page.route('**/auth/refresh', async (route) => {
    calls.push(Date.now());
    const token = tokens[Math.min(calls.length, tokens.length) - 1];
    await route.fulfill({
      status: token ? 200 : 401,
      headers: corsHeaders,
      json: token ? { accessToken: token } : { code: 'UNAUTHENTICATED' },
    });
  });
  return calls;
}

/** 허용한 토큰에만 빈 지원함을 주고, 받은 Authorization을 기록한다. */
async function mockGraphql(page: Page, validToken: string) {
  const received: (string | null)[] = [];
  await page.route('**/graphql', async (route) => {
    if (route.request().method() === 'OPTIONS' || isMeRequest(route))
      return route.fallback();
    const authorization = await route.request().headerValue('authorization');
    received.push(authorization);
    await route.fulfill({
      headers: corsHeaders,
      json:
        authorization === `Bearer ${validToken}` ? emptyList : unauthenticated,
    });
  });
  return received;
}

const emptyBoard = (page: Page) => page.getByText('첫 지원을 준비해 볼까요?');

test('로그인하지 않으면 보던 주소를 들고 로그인 화면으로 간다', async ({
  page,
}) => {
  const calls = await mockRefresh(page, [null]);
  await page.goto('/experiences?tab=specs');

  await expect(page).toHaveURL('/login?returnTo=%2Fexperiences%3Ftab%3Dspecs');
  await expect(
    page.getByRole('link', { name: 'Google로 로그인' }),
  ).toHaveAttribute(
    'href',
    /\/auth\/google\?returnTo=%2Fexperiences%3Ftab%3Dspecs$/,
  );
  await expect(
    page.getByRole('link', { name: 'GitHub로 로그인' }),
  ).toHaveAttribute(
    'href',
    /\/auth\/github\?returnTo=%2Fexperiences%3Ftab%3Dspecs$/,
  );
  expect(calls).toHaveLength(1);
});

test('이미 로그인했으면 보던 화면으로 바로 보낸다', async ({ page }) => {
  await page.goto('/login?returnTo=/experiences');
  await expect(page).toHaveURL('/experiences');
});

for (const returnTo of ['//evil.com', '/\\evil.com', 'https://evil.com']) {
  test(`외부 주소 ${returnTo}로는 보내지 않는다`, async ({ page }) => {
    await mockGraphql(page, 'member-token');
    await page.goto(`/login?returnTo=${encodeURIComponent(returnTo)}`);
    await expect(page).toHaveURL('/applications');
  });
}

for (const [code, title] of [
  ['EMAIL_IN_USE', '이미 다른 계정으로 가입한 이메일이에요'],
  ['OAUTH_FAILED', '로그인하지 못했어요'],
]) {
  test(`로그인 실패(${code})를 안내한다`, async ({ page }) => {
    await mockRefresh(page, [null]);
    await page.goto(`/login?error=${code}`);
    await expect(page.getByRole('main').getByRole('alert')).toContainText(
      title!,
    );
  });
}

test('Access Token을 붙이고, 만료되면 한 번 갱신해 다시 요청한다', async ({
  page,
}) => {
  const [old, renewed] = [accessTokenFor('u1', 1), accessTokenFor('u1', 2)];
  const calls = await mockRefresh(page, [old, renewed]);
  const received = await mockGraphql(page, renewed);
  await page.goto('/applications');

  await expect(emptyBoard(page)).toBeVisible();
  expect(received).toEqual([`Bearer ${old}`, `Bearer ${renewed}`]);
  expect(calls).toHaveLength(2);
});

test('갱신까지 거절되면 로그인 화면으로 간다', async ({ page }) => {
  await mockRefresh(page, ['old', null]);
  await mockGraphql(page, 'new');
  await page.goto('/applications');
  await expect(page).toHaveURL('/login?returnTo=%2Fapplications');
});

test('서버 오류는 로그아웃으로 보지 않고 다시 시도하게 한다', async ({
  page,
}) => {
  await page.route('**/auth/refresh', (route) =>
    route.fulfill({ status: 500, headers: corsHeaders }),
  );
  const received = await mockGraphql(page, 'member-token');
  await page.goto('/applications');
  const retry = page.getByRole('button', { name: '다시 시도' });
  await expect(retry).toBeVisible();
  await expect(page).toHaveURL('/applications');
  // 로그인이 필요 없는 조회까지 막히지 않도록 토큰 없이 보낸다.
  expect(received[0]).toBeNull();

  await mockRefresh(page, ['member-token']);
  await retry.click();
  await expect(emptyBoard(page)).toBeVisible();
});

test('로그인 확인에 실패하면 안내하고 다시 시도하게 한다', async ({ page }) => {
  await page.route('**/auth/refresh', (route) =>
    route.fulfill({ status: 500, headers: corsHeaders }),
  );
  await page.goto('/login?returnTo=/experiences');
  const alert = page.getByText('로그인 상태를 확인하지 못했어요');
  await expect(alert).toBeVisible();
  const failedAgain = page.waitForResponse('**/auth/refresh');
  await page.getByRole('button', { name: '다시 시도' }).click();
  await failedAgain;
  await expect(alert).toBeVisible();

  await mockRefresh(page, ['member-token']);
  await page.getByRole('button', { name: '다시 시도' }).click();
  await expect(page).toHaveURL('/experiences');
});

test('여러 탭이 동시에 열려도 갱신 요청이 겹치지 않는다', async ({
  context,
}) => {
  let running = 0;
  let overlapped = false;
  let count = 0;
  await context.route('**/auth/refresh', async (route) => {
    count += 1;
    running += 1;
    overlapped ||= running > 1;
    await new Promise((resolve) => setTimeout(resolve, 300));
    running -= 1;
    await route.fulfill({ headers: corsHeaders, json: { accessToken: 't' } });
  });
  const pages = await Promise.all([1, 2, 3].map(() => context.newPage()));
  await Promise.all(pages.map((page) => page.goto('/experiences')));
  await expect.poll(() => count).toBe(3);
  await expect.poll(() => running).toBe(0);
  expect(overlapped).toBe(false);
});
