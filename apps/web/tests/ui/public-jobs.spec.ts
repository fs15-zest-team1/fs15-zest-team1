import { expect, test, corsHeaders, isMeRequest, type Page } from './test';

const preview = '/ui-preview/public-jobs';
const sample = Array.from({ length: 4 }, (_, i) => ({
  id: '16ebcd7c-a9f6-4695-87c0-00000000001' + i,
  companyName: '회사 ' + i,
  title: '채용 공고 ' + i,
  roleCategory: i === 0 ? 'DEV' : 'PM',
  location: '서울',
  employmentType: '정규직',
  deadlineAt: i === 0 ? '2027-01-01T16:00:00.000Z' : null,
}));
async function setup(page: Page, member = false) {
  const state = {
    fail: false,
    empty: false,
    imported: member ? ('mine' as string | null) : null,
    role: 'USER',
    imports: 0,
    details: 0,
    importError: '',
    filters: [] as {
      query: string | null;
      roleCategory: string | null;
      limit: number;
      cursor: string | null;
    }[],
  };
  if (!member)
    await page.route('**/auth/refresh', (route) =>
      route.fulfill({ status: 401, headers: corsHeaders }),
    );
  await page.route('**/graphql', async (route) => {
    if (isMeRequest(route)) return route.fallback();
    const headers = {
      ...corsHeaders,
      'access-control-allow-headers': 'content-type,authorization',
    };
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({ headers, status: 204 });
    const { query, variables } = route.request().postDataJSON();
    const reply = (data: object) => route.fulfill({ headers, json: { data } });
    if (query.includes('query JobViewer'))
      return reply({ me: { role: state.role } });
    if (query.includes('mutation ImportPublicJob')) {
      state.imports++;
      expect(variables.id).toBe(sample[0].id);
      if (state.importError === 'CONFLICT') state.imported = 'existing';
      return route.fulfill({
        headers,
        json: {
          errors: [
            {
              message: '등록을 확인해 주세요.',
              extensions:
                state.importError === 'CONFLICT'
                  ? { code: 'CONFLICT', existingId: 'existing' }
                  : {
                      code: 'VALIDATION_ERROR',
                      fieldErrors: { title: '필수', roleCategory: '필수' },
                    },
            },
          ],
        },
      });
    }
    if (state.fail)
      return route.fulfill({
        headers,
        json: { errors: [{ message: '불러오기 실패' }] },
      });
    if (query.includes('query PublicJobDetail')) {
      state.details++;
      return reply({
        publicJobPosting: {
          ...sample.find((row) => row.id === variables.id),
          summaryText: '서비스를 함께 만들어요.',
          originalUrl: 'javascript:void(0)',
          importedApplicationId: state.imported,
        },
      });
    }
    const filter = variables.filter;
    state.filters.push(filter);
    const matches = sample.filter(
      (row) =>
        (!filter.roleCategory || row.roleCategory === filter.roleCategory) &&
        (!filter.query || row.companyName.includes(filter.query)),
    );
    const items = state.empty
      ? []
      : filter.cursor
        ? matches.slice(3)
        : matches.slice(0, 3);
    const more = items.length === 3 && matches.length > 3;
    return reply({
      publicJobPostings: {
        items,
        nextCursor: more ? items[2].id : null,
        hasNextPage: more,
      },
    });
  });
  return state;
}

test('홈에는 공고 세 건까지 노출하고 상세에서 로그인 후 복귀할 경로를 유지한다', async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto(preview);
  await expect(page.getByRole('listitem')).toHaveCount(3);
  expect(state.filters[0]).toMatchObject({
    limit: 3,
    includeExpired: false,
    cursor: null,
  });
  await expect(page.getByText('2027년 1월 2일 마감')).toBeVisible();
  await expect(
    page.getByRole('link', { name: '공고 전체 보기' }),
  ).toHaveAttribute('href', '/jobs');
  await page.getByRole('link', { name: /채용 공고 0/ }).click();
  const path = '/jobs/' + sample[0].id;
  await expect(page).toHaveURL(path);
  await expect(page.getByText('서비스를 함께 만들어요.')).toBeVisible();
  await expect(page.getByRole('link', { name: '로그인' })).toHaveAttribute(
    'href',
    '/login?returnTo=' + encodeURIComponent(path),
  );
  await expect(
    page.getByRole('link', { name: '지원함에 추가' }),
  ).toHaveAttribute('href', '/login?returnTo=' + encodeURIComponent(path));
  expect(state.imports).toBe(0);
  await expect(page.getByRole('link', { name: /공고 원문/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: '내 지원 건 보기' })).toHaveCount(
    0,
  );
});

test('공개 목록에서 더 보기·직군 선택·검색을 하면 커서를 재설정한다', async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto('/jobs');
  await page.getByRole('button', { name: '공고 더 보기' }).click();
  await expect(page.getByText('채용 공고 3')).toBeVisible();
  expect(state.filters.at(-1)?.cursor).toBe(sample[2].id);
  await page.getByRole('combobox', { name: '직군' }).click();
  await page.getByRole('option', { name: '개발' }).click();
  await expect(page.getByText('채용 공고 3')).toHaveCount(0);
  expect(state.filters.at(-1)).toMatchObject({
    cursor: null,
    roleCategory: 'DEV',
  });
  await page.getByRole('searchbox').fill('회사 1');
  await page.getByRole('button', { name: '검색' }).click();
  await expect(page.getByText('조건에 맞는 공고가 없어요.')).toBeVisible();
  expect(state.filters.at(-1)).toMatchObject({ cursor: null, query: '회사 1' });
  await page.getByRole('button', { name: '검색 조건 초기화' }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('');
  await expect(page.getByRole('searchbox')).toBeFocused();
  await expect(page.getByRole('combobox', { name: '직군' })).toContainText(
    '전체 직군',
  );
  await expect(page.getByText('채용 공고 1')).toBeVisible();
});

test('회원 확인이 늦어도 직군과 적용한 검색어, 입력 중인 내용을 모두 유지한다', async ({
  page,
}) => {
  const state = await setup(page, true);
  const viewer = Promise.withResolvers<void>();
  await page.route('**/graphql', async (route) => {
    if (route.request().postData()?.includes('query JobViewer')) {
      await viewer.promise;
    }
    return route.fallback();
  });
  await page.goto('/jobs');
  const role = page.getByRole('combobox', { name: '직군' });
  const search = page.getByRole('searchbox');
  try {
    await role.click();
    await page.getByRole('option', { name: '개발' }).click();
    await search.fill('회사 1');
    await search.press('Enter');
    await expect(page.getByText('조건에 맞는 공고가 없어요.')).toBeVisible();
    await search.fill('회사 0');
  } finally {
    viewer.resolve();
  }
  await expect(
    page.getByRole('link', { name: '지원함', exact: true }),
  ).toBeVisible();
  await expect(search).toHaveValue('회사 0');
  await expect(role).toHaveText(/개발/);
  await expect(page.getByText('조건에 맞는 공고가 없어요.')).toBeVisible();
  expect(state.filters.at(-1)).toMatchObject({
    query: '회사 1',
    roleCategory: 'DEV',
  });
  await search.press('Enter');
  await expect(page.getByText('채용 공고 0')).toBeVisible();
});

test('미리보기 오류를 재시도하고 모집 중인 공고가 없어도 전체 보기 링크를 유지한다', async ({
  page,
}) => {
  const state = await setup(page);
  state.fail = true;
  await page.goto(preview);
  await expect(page.getByText('공고를 불러오지 못했어요.')).toBeVisible();
  state.fail = false;
  state.empty = true;
  await page.getByRole('button', { name: '다시 시도' }).click();
  await expect(page.getByText('현재 모집 중인 공고가 없어요.')).toBeVisible();
  await expect(
    page.getByRole('link', { name: '공고 전체 보기' }),
  ).toBeVisible();
  await expect(page.getByText('검색 조건 초기화')).toHaveCount(0);
});

test('추가 조회가 실패하면 기존 공고를 유지하고 같은 커서로 재시도한다', async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto('/jobs');
  const more = page.getByRole('button', { name: '공고 더 보기' });
  await expect(more).toBeVisible();
  state.fail = true;
  await more.click();
  await expect(page.getByText('추가 공고를 불러오지 못했어요.')).toBeVisible();
  await expect(page.getByText('채용 공고 0')).toBeVisible();
  state.fail = false;
  await page.getByRole('button', { name: '다시 시도' }).click();
  await expect(page.getByText('채용 공고 3')).toBeVisible();
  expect(state.filters.at(-1)?.cursor).toBe(sample[2].id);
  await expect(page.getByText('채용 공고 0')).toHaveCount(1);
});

test('동시 담기 충돌에서 기존 지원 건을 안내하고 자동으로 재시도하지 않는다', async ({
  page,
}) => {
  const state = await setup(page, true);
  state.imported = null;
  state.importError = 'CONFLICT';
  await page.goto('/jobs/' + sample[0].id);
  await page.getByRole('button', { name: '지원함에 추가' }).click();
  await expect(page.getByText('이미 지원함에 담은 공고입니다.')).toBeVisible();
  await expect(
    page.getByRole('link', { name: '내 지원 건 보기' }),
  ).toHaveAttribute('href', '/applications/existing');
  expect(state.imports).toBe(1);
});

test('동시 담기 뒤 다른 탭에서 삭제된 지원 건은 재조회 시 다시 담을 수 있다', async ({
  page,
}) => {
  const state = await setup(page, true);
  state.imported = null;
  state.importError = 'CONFLICT';
  await page.goto('/jobs/' + sample[0].id);
  const add = page.getByRole('button', { name: '지원함에 추가' });
  await expect(add).toBeVisible();
  const before = state.details;
  await add.click();
  await expect.poll(() => state.details).toBeGreaterThan(before);
  await expect(
    page.getByRole('link', { name: '내 지원 건 보기' }),
  ).toBeVisible();
  const after = state.details;
  state.imported = null;
  await page.evaluate(() =>
    window.dispatchEvent(new Event('visibilitychange')),
  );
  await expect.poll(() => state.details).toBeGreaterThan(after);
  await expect(add).toBeVisible();
  await expect(page.getByRole('link', { name: '내 지원 건 보기' })).toHaveCount(
    0,
  );
  expect(state.imports).toBe(1);
});

test('공고 필수 정보가 없으면 누락 항목과 직접 등록 경로를 알린다', async ({
  page,
}) => {
  const state = await setup(page, true);
  state.imported = null;
  state.importError = 'VALIDATION_ERROR';
  await page.goto('/jobs/' + sample[0].id);
  await page.getByRole('button', { name: '지원함에 추가' }).click();
  await expect(page.getByText(/공고명, 직군/)).toBeVisible();
  await expect(
    page.getByRole('link', { name: '공고 직접 등록' }),
  ).toHaveAttribute('href', '/applications/new');
  expect(state.imports).toBe(1);
});

test('관리자에게 담기와 개인 지원 건 링크를 표시하지 않는다', async ({
  page,
}) => {
  const state = await setup(page, true);
  state.role = 'ADMIN';
  await page.goto('/jobs/' + sample[0].id);
  await expect(page.getByText('관리자', { exact: true })).toBeVisible();
  await expect(page.getByRole('article')).toBeVisible();
  await expect(page.getByText('지원함에 추가')).toHaveCount(0);
  await expect(page.getByText('내 지원 건 보기')).toHaveCount(0);
});

test('회원에게 지원 건 바로가기를 표시하고 좁은 화면에서도 공고를 읽을 수 있다', async ({
  page,
}) => {
  await setup(page, true);
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto(preview);
  await expect(page.getByRole('listitem')).toHaveCount(3);
  expect(
    await page
      .getByRole('main')
      .evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
  await page.getByRole('link', { name: /채용 공고 1/ }).click();
  await expect(
    page.getByRole('link', { name: '내 지원 건 보기' }),
  ).toHaveAttribute('href', '/applications/mine');
  await expect(
    page.getByRole('article').getByText('마감일 미정'),
  ).toBeVisible();
});
