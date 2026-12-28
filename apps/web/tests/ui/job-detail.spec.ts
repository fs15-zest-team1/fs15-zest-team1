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
