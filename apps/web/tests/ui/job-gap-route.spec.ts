import { coverLetterSelection } from '../../src/app/applications/[appId]/gap-analysis/cover-letter-selection';
import type { JobGapFieldsFragment } from '../../src/gql/graphql';
import { test, expect, corsHeaders, isMeRequest, type Page } from './test';

const appId = '16ebcd7c-a9f6-4695-87c0-000000000021';
const path = '/applications/' + appId + '/gap-analysis';
const exp = {
  id: '16ebcd7c-a9f6-4695-87c0-000000000010',
  title: '주문 검색 최적화',
};
const saved: JobGapFieldsFragment = {
  id: '16ebcd7c-a9f6-4695-87c0-000000000011',
  applicationId: appId,
  analyzedAt: '2026-12-29T18:30:00.000Z',
  isStale: false,
  overallFitScore: 75,
  radarScores: [
    { axis: 'PROBLEM_ANALYSIS', requiredScore: 75, myScore: 88 },
    { axis: 'DOMAIN_DESIGN', requiredScore: 80, myScore: 83 },
    { axis: 'EXECUTION_QUALITY', requiredScore: 90, myScore: 70 },
    { axis: 'DATA_IMPACT', requiredScore: 80, myScore: 72 },
    { axis: 'COLLAB_COMM', requiredScore: 70, myScore: 0 },
    { axis: 'OWNERSHIP_GROWTH', requiredScore: 0, myScore: 0 },
  ],
  requirementChecks: [
    {
      requirementType: 'REQUIRED',
      requirementText: 'SQL 개발 경험',
      isMet: true,
      evidenceSummary: '검색 지연을 개선했습니다.',
      relatedExperienceId: exp.id,
      defenseGuide: null,
    },
  ],
  recommendedExperiences: [
    {
      experienceId: exp.id,
      matchScore: 90,
      reason: '검색 성능 개선 경험이 있습니다.',
    },
  ],
};

async function setup(page: Page) {
  const state = {
    queries: 0,
    runs: 0,
    grants: 0,
    role: 'USER',
    closed: false,
    skills: ['SQL'],
    experiences: [exp],
    result: null as JobGapFieldsFragment | null,
    readError: '',
    runError: '',
  };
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
    const fail = (code: string) =>
      route.fulfill({
        headers,
        json: {
          errors: [
            {
              extensions: {
                code,
                ...(code === 'VALIDATION_ERROR'
                  ? { fieldErrors: { jobPosting: '공고 보완 필요' } }
                  : {}),
              },
              message: '분석 요청을 확인해 주세요.',
            },
          ],
        },
      });
    if (query.includes('query JobViewer'))
      return reply({ me: { role: state.role } });
    if (query.includes('mutation GrantAiConsent')) {
      state.grants++;
      state.runError = '';
      return reply({ grantAiConsent: { id: 'u1' } });
    }
    if (variables?.appId !== appId) return route.fallback();
    if (query.includes('query GetJobGap')) {
      state.queries++;
      if (state.readError) return fail(state.readError);
      return reply({
        application: {
          id: appId,
          isClosed: state.closed,
          jobPosting: {
            companyName: '감귤',
            positionTitle: '개발자',
            requiredSkills: state.skills,
            mainTasks: [],
            qualifications: [],
            preferredQualifications: [],
          },
        },
        experiences: state.experiences,
        jobGapAnalysis: state.result,
      });
    }
    if (query.includes('mutation RunJobGap')) {
      state.runs++;
      if (state.runError) return fail(state.runError);
      state.result = saved;
      return reply({
        runJobGapAnalysis: { remainingAiQuota: 29, gapAnalysis: saved },
      });
    }
    return route.fallback();
  });
  return state;
}

test('자소서 주소에는 현재 지원 건과 본인 경험의 ID만 선택 순서로 담는다', () => {
  const other = '16ebcd7c-a9f6-4695-87c0-000000000014';
  const removed = '16ebcd7c-a9f6-4695-87c0-000000000018';
  const titles = new Map([
    [exp.id, exp.title],
    [other, '고객 인터뷰 & 분석'],
  ]);
  expect(
    coverLetterSelection(appId, [other, removed, exp.id, other], titles),
  ).toEqual({
    href: `/applications/${appId}/cover-letters?experienceIds=${other},${exp.id}`,
    titles: ['고객 인터뷰 & 분석', exp.title],
  });
  expect(coverLetterSelection(appId, [removed], titles)).toBeNull();
  expect(coverLetterSelection(appId, [], titles)).toBeNull();
  expect(coverLetterSelection('another', [exp.id], titles)?.href).toBe(
    '/applications/another/cover-letters?experienceIds=' + exp.id,
  );
});

test('직접 고른 경험은 확인 후 해제할 수 있고 자소서 열기 전에는 화면을 이동하지 않는다', async ({
  page,
}) => {
  const state = await setup(page);
  state.result = saved;
  state.experiences.push({
    id: '16ebcd7c-a9f6-4695-87c0-000000000014',
    title: '고객 인터뷰',
  });
  await page.goto(path);
  await page.getByRole('button', { name: '경험 직접 선택' }).click();
  const drawer = page.getByRole('dialog', { name: '경험 직접 선택' });
  await drawer.getByRole('checkbox', { name: '고객 인터뷰' }).check();
  await drawer.getByRole('checkbox', { name: exp.title }).check();
  await drawer.getByRole('button', { name: '경험 2개 확인' }).press('Enter');
  const selection = page.getByRole('region', { name: '선택한 경험' });
  await expect(selection.getByRole('listitem')).toHaveText([
    '고객 인터뷰',
    exp.title,
  ]);
  await expect(
    selection.getByRole('button', { name: '경험 제목 복사' }),
  ).toBeVisible();
  await expect(page).toHaveURL(path);
  await selection.getByRole('button', { name: '선택 해제' }).click();
  await expect(selection).toHaveCount(0);
  expect(state.runs).toBe(0);
});

test('실제 경로에서 요청할 때만 실행하고 새로고침하면 저장한 결과를 읽는다', async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto(path);
  const start = page.getByRole('button', { name: '역량 분석 시작' });
  await expect(start).toBeVisible();
  expect(state.runs).toBe(0);
  await start.click();
  await expect(page.getByText('오늘 남은 AI 사용 횟수 29회')).toBeVisible();
  await expect(page.getByText(/분석일 2026년 12월 30일/)).toBeVisible();
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(7);
  await expect(page.getByText('해당 없음')).toBeVisible();
  await expect(page.getByText('근거 부족', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('근거 경험 · ' + exp.title)).toBeVisible();
  expect(state.runs).toBe(1);
  await page.getByRole('checkbox', { name: exp.title }).check();
  await page.getByRole('button', { name: '선택한 경험 1개 확인' }).click();
  await expect(page.getByRole('region', { name: '선택한 경험' })).toContainText(
    exp.title,
  );
  await expect(page).toHaveURL(path);
});

test('구조화된 정보가 없는 기존 공고도 분석 전에 공고 보완을 안내한다', async ({
  page,
}) => {
  const state = await setup(page);
  state.skills = [];
  await page.goto(path);
  await expect(page.getByRole('button', { name: '공고 수정' })).toBeVisible();
  await expect(page.getByText(/공고 본문을 참고해/)).toBeVisible();
  expect(state.runs).toBe(0);
});

test('판단할 요구 사항이 없으면 공고 수정을 안내하고 자동 재실행하지 않는다', async ({
  page,
}) => {
  const state = await setup(page);
  state.runError = 'VALIDATION_ERROR';
  await page.goto(path);
  await page.getByRole('button', { name: '역량 분석 시작' }).click();
  await expect(
    page.getByText('공고의 요구 역량을 판단하기 어려워요.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: '공고 수정' })).toBeVisible();
  await expect(page.getByText('종합 적합도')).toHaveCount(0);
  expect(state.runs).toBe(1);
});

test('분석 직후 재조회가 실패해도 결과를 유지하고 조회만 재시도한다', async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto(path);
  const start = page.getByRole('button', { name: '역량 분석 시작' });
  await expect(start).toBeVisible();
  state.readError = 'INTERNAL_SERVER_ERROR';
  await start.click();
  const retry = page.getByRole('button', { name: '다시 불러오기' });
  await expect(retry).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
  state.readError = '';
  await retry.click();
  await expect(retry).toHaveCount(0);
  await expect(page.getByRole('table')).toBeVisible();
  expect(state.runs).toBe(1);
});

test('분석 실패와 한도 초과 시 기존 결과와 직접 선택을 유지한다', async ({
  page,
}) => {
  const state = await setup(page);
  state.result = { ...saved, isStale: true };
  state.runError = 'AI_UPSTREAM_ERROR';
  await page.goto(path);
  await expect(
    page.getByText('분석 이후 공고 또는 내 정보가 변경됐습니다.'),
  ).toBeVisible();
  await page.getByRole('button', { name: '다시 분석' }).click();
  await expect(page.getByText('분석을 완료하지 못했습니다.')).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
  state.runError = 'AI_QUOTA_EXCEEDED';
  await page.getByRole('button', { name: '다시 시도' }).click();
  await expect(
    page.getByText('오늘의 AI 사용 한도를 모두 사용했습니다.'),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: '경험 직접 선택' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: '다시 분석' })).toHaveCount(0);
  expect(state.runs).toBe(2);
});

test('한국 시간 자정에 한도 안내를 해제하되 자동으로 재실행하지 않는다', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-12-29T14:58:00.000Z') });
  const state = await setup(page);
  state.runError = 'AI_QUOTA_EXCEEDED';
  await page.goto(path);
  const start = page.getByRole('button', { name: '역량 분석 시작' });
  await start.click();
  await expect(
    page.getByText('오늘의 AI 사용 한도를 모두 사용했습니다.'),
  ).toBeVisible();
  await page.clock.fastForward('03:00');
  await expect(start).toBeVisible();
  expect(state.runs).toBe(1);
});

test('종료 또는 삭제되는 지원 건에서는 화면 상태를 다시 확인한다', async ({
  page,
}) => {
  const state = await setup(page);
  state.result = saved;
  await page.goto(path);
  const run = page.getByRole('button', { name: '다시 분석' });
  await expect(run).toBeVisible();
  state.closed = true;
  state.runError = 'APPLICATION_CLOSED';
  await run.click();
  await expect(page.getByText('종료된 지원 건입니다.')).toBeVisible();
  await expect(run).toHaveCount(0);
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await expect(page.getByRole('table')).toBeVisible();
  state.readError = 'NOT_FOUND';
  await page.reload();
  await expect(
    page.getByText('지원 건 또는 공고를 찾을 수 없습니다.'),
  ).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  expect(state.runs).toBe(1);
});

test('종료 후 상태 정정 시 이전 종료 오류를 지우고 수동 재분석만 허용한다', async ({
  page,
}) => {
  const state = await setup(page);
  state.result = saved;
  await page.goto(path);
  const run = page.getByRole('button', { name: '다시 분석' });
  await expect(run).toBeVisible();
  state.closed = true;
  state.runError = 'APPLICATION_CLOSED';
  await run.click();
  await expect(page.getByText('종료된 지원 건입니다.')).toBeVisible();
  state.closed = false;
  state.runError = '';
  state.result = { ...saved, isStale: true };
  await page.evaluate(() =>
    window.dispatchEvent(new Event('visibilitychange')),
  );
  await expect(
    page.getByText('분석 이후 공고 또는 내 정보가 변경됐습니다.'),
  ).toBeVisible();
  await expect(page.getByText('분석을 완료하지 못했습니다.')).toHaveCount(0);
  await expect(run).toBeVisible();
  expect(state.runs).toBe(1);
  await run.click();
  await expect(page.getByText('오늘 남은 AI 사용 횟수 29회')).toBeVisible();
  expect(state.runs).toBe(2);
});

test('경험이 없으면 등록을 안내하고 관리자는 사용자 데이터를 읽지 않는다', async ({
  page,
}) => {
  const state = await setup(page);
  state.role = 'ADMIN';
  await page.goto(path);
  await expect(
    page.getByText('개인 회원만 공고를 관리할 수 있어요.'),
  ).toBeVisible();
  expect(state.queries).toBe(0);
  state.role = 'USER';
  state.experiences = [];
  await page.reload();
  await expect(page.getByRole('button', { name: '경험 등록' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: '역량 분석 시작' }),
  ).toHaveCount(0);
  expect(state.runs).toBe(0);
});

test('동의가 필요한 분석은 동의 저장 후 한 번만 재개한다', async ({ page }) => {
  const state = await setup(page);
  state.runError = 'AI_CONSENT_REQUIRED';
  await page.goto(path);
  await page.getByRole('button', { name: '역량 분석 시작' }).click();
  const consent = page.getByRole('dialog', { name: '외부 AI 이용 동의' });
  await expect(consent).toBeVisible();
  expect(state.runs).toBe(1);
  await consent.getByRole('button', { name: '동의하기' }).click();
  await expect(page.getByText('오늘 남은 AI 사용 횟수 29회')).toBeVisible();
  expect(state.grants).toBe(1);
  expect(state.runs).toBe(2);
});

test('동의 없이 직접 작성을 선택하면 재실행하지 않고 경험을 고를 수 있다', async ({
  page,
}) => {
  const state = await setup(page);
  state.runError = 'AI_CONSENT_REQUIRED';
  await page.goto(path);
  await page.getByRole('button', { name: '역량 분석 시작' }).click();
  await page.getByRole('button', { name: '동의 없이 직접 작성' }).click();
  await page.getByRole('button', { name: '경험 직접 선택' }).click();
  await expect(page.getByRole('checkbox', { name: exp.title })).toBeVisible();
  await expect(page.getByText('분석을 완료하지 못했습니다.')).toHaveCount(0);
  expect(state.grants).toBe(0);
  expect(state.runs).toBe(1);
});
