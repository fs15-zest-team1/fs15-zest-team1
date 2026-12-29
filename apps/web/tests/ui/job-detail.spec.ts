import { expect, test, corsHeaders, isMeRequest } from './test';
import type { GetJobQuery } from '../../src/gql/graphql';

test('종료 공고는 수정할 수 없고 삭제 실패 후에는 다시 시도할 수 있다', async ({
  page,
}) => {
  const data: GetJobQuery = {
    application: {
      id: 'closed-app',
      isClosed: true,
      jobPosting: {
        id: 'closed-job',
        companyName: '오솔지도',
        positionTitle: '프론트엔드 개발자',
        roleCategory: 'DEV',
        sourceUrl: null,
        rawContent: '지도 기반 서비스를 개발합니다.',
        requiredSkills: ['React', 'TypeScript'],
        mainTasks: ['지도 검색 화면 개발'],
        qualifications: ['웹 애플리케이션 개발 경험'],
        preferredQualifications: [],
        deadlineAt: null,
      },
    },
  };
  const requestedIds: string[] = [];
  await page.route('**/graphql', async (route) => {
    if (isMeRequest(route)) return route.fallback();
    const headers = {
      ...corsHeaders,
      'access-control-allow-headers': 'content-type,authorization',
    };
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({ headers, status: 204 });
    const { query, variables } = route.request().postDataJSON();
    if (query.includes('query JobViewer'))
      return route.fulfill({
        headers,
        json: { data: { me: { role: 'USER' } } },
      });
    if (query.includes('query GetJob'))
      return route.fulfill({ headers, json: { data } });
    if (!query.includes('mutation DeleteJob')) return route.fallback();
    requestedIds.push(variables.id);
    return route.fulfill({
      headers,
      json: {
        errors: [
          {
            message: '서버 오류',
            extensions: { code: 'INTERNAL_SERVER_ERROR' },
          },
        ],
      },
    });
  });
  await page.goto('/applications/closed-app/job');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await expect(page.getByText(/종료된 지원 건의 공고/)).toBeVisible();
  await expect(button('공고 수정')).toHaveCount(0);
  await button('공고 삭제').click();
  await expect(page.getByRole('alertdialog')).toContainText('오솔지도');
  expect(requestedIds).toHaveLength(0);
  await button('함께 삭제').click();
  await expect(
    page.getByText('삭제하지 못했어요. 다시 시도해 주세요.'),
  ).toBeVisible();
  await expect(page.getByText('지도 기반 서비스를 개발합니다.')).toBeVisible();
  await button('공고 삭제').click();
  await button('함께 삭제').click();
  await expect.poll(() => requestedIds).toEqual(['closed-job', 'closed-job']);
});

test('관리자에게 등록 폼과 공고 상세를 노출하지 않는다', async ({ page }) => {
  const calls: string[] = [];
  await page.route('**/graphql', async (route) => {
    if (isMeRequest(route)) return route.fallback();
    const headers = {
      ...corsHeaders,
      'access-control-allow-headers': 'content-type,authorization',
    };
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({ headers, status: 204 });
    const { query } = route.request().postDataJSON();
    if (!query.includes('query JobViewer')) calls.push(query);
    return route.fulfill({
      headers,
      json: { data: { me: { role: 'ADMIN' } } },
    });
  });
  for (const path of ['/applications/new', '/applications/other/job']) {
    await page.goto(path);
    await expect(
      page.getByText('개인 회원만 공고를 관리할 수 있어요.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: '수동 등록' })).toHaveCount(
      0,
    );
  }
  expect(calls).toHaveLength(0);
});

test('타인 공고는 조회 중 스켈레톤을 표시하고 권한 안내 후 지원함으로 이동한다', async ({
  page,
}) => {
  let resume!: () => void;
  const waiting = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route('**/graphql', async (route) => {
    if (isMeRequest(route)) return route.fallback();
    const headers = {
      ...corsHeaders,
      'access-control-allow-headers': 'content-type,authorization',
    };
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({ headers, status: 204 });
    const { query } = route.request().postDataJSON();
    if (query.includes('query JobViewer'))
      return route.fulfill({
        headers,
        json: { data: { me: { role: 'USER' } } },
      });
    if (query.includes('query GetJob')) await waiting;
    return route.fulfill({
      headers,
      json: {
        errors: [{ message: '거부', extensions: { code: 'FORBIDDEN' } }],
      },
    });
  });
  await page.goto('/applications/other/job');
  await expect(page.getByText('공고를 불러오고 있어요.')).toBeAttached();
  resume();
  await expect(page.getByText('이 공고에 접근할 권한이 없어요.')).toBeVisible();
  await expect(page.getByText('공고를 찾을 수 없어요.')).toHaveCount(0);
  await expect(page).toHaveURL(/\/applications$/, { timeout: 15000 });
});

test('편집 중 다른 탭에서 공고가 삭제돼도 미저장 이탈 확인 후 지원함으로 돌아간다', async ({
  page,
}) => {
  let deleted = false;
  const data: GetJobQuery = {
    application: {
      id: 'editing-app',
      isClosed: false,
      jobPosting: {
        id: 'editing-job',
        companyName: '오솔지도',
        positionTitle: '개발자',
        roleCategory: 'DEV',
        sourceUrl: null,
        rawContent: '지도 서비스 개발',
        requiredSkills: [],
        mainTasks: [],
        qualifications: [],
        preferredQualifications: [],
        deadlineAt: null,
      },
    },
  };
  await page.route('**/graphql', async (route) => {
    if (isMeRequest(route)) return route.fallback();
    const headers = {
      ...corsHeaders,
      'access-control-allow-headers': 'content-type,authorization',
    };
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({ headers, status: 204 });
    const { query } = route.request().postDataJSON();
    if (query.includes('query JobViewer'))
      return route.fulfill({
        headers,
        json: { data: { me: { role: 'USER' } } },
      });
    if (query.includes('query GetJob') && !deleted)
      return route.fulfill({ headers, json: { data } });
    return route.fulfill({
      headers,
      json: {
        errors: [{ message: '삭제된 공고', extensions: { code: 'NOT_FOUND' } }],
      },
    });
  });
  await page.goto('/applications/editing-app/job');
  await page.getByRole('button', { name: '공고 수정' }).click();
  await page.getByRole('textbox', { name: '기업명' }).fill('수정 중');
  deleted = true;
  await page.evaluate(() =>
    window.dispatchEvent(new Event('visibilitychange')),
  );
  const link = page.getByRole('link', { name: '지원함으로 돌아가기' });
  await expect(link).toBeVisible({ timeout: 10000 });
  await link.click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('저장하지 않은 검수 내용');
  await dialog.getByRole('button', { name: '계속 검수하기' }).click();
  await expect(link).toBeVisible();
  await link.click();
  await dialog.getByRole('button', { name: '나가기' }).click();
  await expect(page).toHaveURL(/\/applications$/);
});
