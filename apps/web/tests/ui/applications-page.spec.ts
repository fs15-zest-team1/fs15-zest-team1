import { expect, isMeRequest, test, type Page } from './test';

async function respond(page: Page, body: object) {
  await page.route('**/graphql', (route) =>
    route.fulfill({
      json: body,
      headers: {
        'access-control-allow-origin': 'http://127.0.0.1:3105',
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type',
      },
    }),
  );
}

test('API 목록을 회원 셸 안의 칸반에 표시', async ({ page }) => {
  await respond(page, {
    data: {
      applications: [
        {
          __typename: 'Application',
          id: '1',
          currentStatus: 'APPLIED',
          appliedAt: '2026-12-09T12:00:00+09:00',
          closedAt: null,
          schedules: [],
          jobPosting: {
            __typename: 'JobPosting',
            id: 'j1',
            companyName: '모노랩',
            positionTitle: '프론트엔드 엔지니어',
          },
        },
      ],
      applicationStats: { byStatus: [] },
    },
  });
  await page.goto('/applications');

  await expect(
    page.getByRole('heading', { level: 1, name: '지원함' }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('navigation', { name: '회원 내비게이션' })
      .getByRole('link', { name: '지원함' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(
    page.getByRole('link', { name: '공고 등록', exact: true }),
  ).toHaveAttribute('href', '/applications/new');
  const card = page
    .getByRole('region', { name: '지원 완료' })
    .getByRole('article');
  await expect(card).toContainText('모노랩');
  await expect(card).toContainText('프론트엔드 엔지니어');
  await expect(card).toContainText('12.09 지원');
  await expect(card.getByRole('link')).toHaveAttribute(
    'href',
    '/applications/1',
  );
});

test('목록이 비면 온보딩, 오류면 다시 시도', async ({ page }) => {
  await respond(page, {
    data: { applications: [], applicationStats: { byStatus: [] } },
  });
  await page.goto('/applications');
  await expect(
    page.getByRole('button', { name: '공고 탐색 (준비 중)' }),
  ).toBeVisible();

  await page.unroute('**/graphql');
  await respond(page, {
    errors: [
      {
        message: '로그인이 필요합니다',
        extensions: { code: 'UNAUTHENTICATED' },
      },
    ],
  });
  await page.reload();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    '지원 목록을 불러오지 못했어요',
  );
  await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible();
});

test('리스트 보기로 바꾸고 검색·필터하면 API 조건으로 다시 읽는다', async ({
  page,
}) => {
  const filters: unknown[] = [];
  await page.route('**/graphql', async (route) => {
    const headers = {
      'access-control-allow-origin': 'http://127.0.0.1:3105',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type',
    };
    if (route.request().method() !== 'POST') {
      return route.fulfill({ status: 204, headers });
    }
    if (isMeRequest(route)) return route.fallback();
    const filter = route.request().postDataJSON().variables?.filter;
    filters.push(filter);
    await route.fulfill({
      headers,
      json: {
        data: {
          applications: filter?.query
            ? []
            : [
                {
                  __typename: 'Application',
                  id: '1',
                  currentStatus: 'APPLIED',
                  appliedAt: '2026-12-09T12:00:00+09:00',
                  closedAt: null,
                  schedules: [],
                  jobPosting: {
                    __typename: 'JobPosting',
                    id: 'j1',
                    companyName: '모노랩',
                    positionTitle: '프론트엔드 엔지니어',
                  },
                },
              ],
          applicationStats: { byStatus: [{ status: 'APPLIED', count: 1 }] },
        },
      },
    });
  });
  await page.goto('/applications');

  await page.getByRole('button', { name: '리스트' }).click();
  await expect(
    page.getByRole('list', { name: '지원 목록' }).getByRole('link'),
  ).toHaveAttribute('href', '/applications/1');

  await page.getByRole('combobox', { name: '상태' }).click();
  await page.getByRole('option', { name: '지원 완료 (1)' }).click();
  await expect.poll(() => filters.at(-1)).toEqual({ status: 'APPLIED' });

  // 칸반은 열이 곧 상태라 상태 조건을 보내지 않는다.
  await page.getByRole('button', { name: '칸반' }).click();
  await expect(page.getByRole('region', { name: '지원 완료' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '전체 지원' })).toBeVisible();

  await page.getByRole('searchbox').fill('  없는 회사  ');
  await expect.poll(() => filters.at(-1)).toEqual({ query: '없는 회사' });
  await expect(page.getByText('조건에 맞는 지원 건이 없어요')).toBeVisible();

  await page.getByRole('button', { name: '검색 조건 초기화' }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('');
  await expect(page.getByRole('region', { name: '지원 완료' })).toBeVisible();
});

test('결과 없는 검색을 오래 둔 뒤 지워도 빈 지원함으로 보이지 않는다', async ({
  page,
}) => {
  let release = () => {};
  let held = Promise.resolve();
  await page.route('**/graphql', async (route) => {
    const headers = {
      'access-control-allow-origin': 'http://127.0.0.1:3105',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type',
    };
    if (route.request().method() !== 'POST') {
      return route.fulfill({ status: 204, headers });
    }
    if (isMeRequest(route)) return route.fallback();
    const filter = route.request().postDataJSON().variables?.filter;
    await held;
    await route.fulfill({
      headers,
      json: {
        data: {
          applications: filter
            ? []
            : [
                {
                  __typename: 'Application',
                  id: '1',
                  currentStatus: 'APPLIED',
                  appliedAt: null,
                  closedAt: null,
                  schedules: [],
                  jobPosting: {
                    __typename: 'JobPosting',
                    id: 'j1',
                    companyName: '모노랩',
                    positionTitle: '프론트엔드 엔지니어',
                  },
                },
              ],
          applicationStats: { byStatus: [{ status: 'APPLIED', count: 1 }] },
        },
      },
    });
  });
  await page.clock.install();
  await page.goto('/applications');
  const search = page.getByRole('searchbox');
  await search.fill('없는 회사');
  await page.clock.runFor(500);
  await expect(page.getByText('조건에 맞는 지원 건이 없어요')).toBeVisible();

  // 조건 없는 목록의 캐시가 지워지는 시간(5분)을 넘긴다.
  await page.clock.fastForward('06:00');
  held = new Promise<void>((resolve) => (release = resolve));
  await search.fill('');
  await page.clock.runFor(500);
  await expect(page.getByRole('heading', { name: '전체 지원' })).toBeVisible();
  await expect(page.getByText('첫 지원을 준비해 볼까요?')).toHaveCount(0);
  await expect(search).toBeFocused();

  release();
  await expect(page.getByRole('region', { name: '지원 완료' })).toBeVisible();
});
