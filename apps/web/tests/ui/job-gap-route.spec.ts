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
    jobUpdatedAt: '2026-12-28T10:00:00Z',
    closed: false,
    skills: ['SQL'],
    experiences: [exp],
    result: null as JobGapFieldsFragment | null,
    readError: '',
    runError: '',
    quotaResetAt: undefined as string | undefined,
    validationField: 'jobPosting',
    waitForRun: Promise.resolve(),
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
                quotaResetAt: state.quotaResetAt,
                ...(code === 'VALIDATION_ERROR'
                  ? { fieldErrors: { [state.validationField]: '보완 필요' } }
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
    if (query.includes('query Applications('))
      return reply({ applications: [] });
    if (variables?.appId !== appId) return route.fallback();
    if (query.includes('query GetJobGap')) {
      state.queries++;
      if (state.readError) return fail(state.readError);
      return reply({
        application: {
          id: appId,
          isClosed: state.closed,
          jobPosting: {
            updatedAt: state.jobUpdatedAt,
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
      await state.waitForRun;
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

// Replace the entire GapScreen subtree, keeping the app's QueryClient alive.
// A short router back/forward alone can reuse the same component in Next.js.
async function remountGap(
  page: Page,
  state: Awaited<ReturnType<typeof setup>>,
) {
  const refresh = async () => {
    // The member query remains fresh for the first minute.
    await page.clock.fastForward('01:05');
    await page.evaluate(() =>
      window.dispatchEvent(new Event('visibilitychange')),
    );
  };
  state.role = 'ADMIN';
  await refresh();
  await expect(
    page.getByText('개인 회원만 공고를 관리할 수 있어요.'),
  ).toBeVisible();
  state.role = 'USER';
  await refresh();
  await expect(
    page.getByRole('link', { name: '지원 상세로 돌아가기' }),
  ).toBeVisible();
}

for (const outcome of ['success', 'AI_UPSTREAM_ERROR', 'AI_QUOTA_EXCEEDED']) {
  test(`분석 화면이 새로 만들어져도 진행 중이던 분석의 완료 상태를 표시한다 - ${outcome}`, async ({
    page,
  }) => {
    await page.clock.install({ time: new Date('2026-12-29T08:00:00Z') });
    const state = await setup(page);
    const pending = Promise.withResolvers<void>();
    state.waitForRun = pending.promise;
    state.runError = outcome === 'success' ? '' : outcome;
    await page.goto(path);
    await page.getByRole('button', { name: '역량 분석 시작' }).click();
    try {
      await expect.poll(() => state.runs).toBe(1);
      await remountGap(page, state);
      await expect(
        page.getByRole('button', { name: '분석 중…' }),
      ).toBeDisabled();
    } finally {
      pending.resolve();
    }
    await expect(page.getByRole('button', { name: '분석 중…' })).toHaveCount(0);
    // Cross the default five-minute mutation GC boundary after remount.
    await page.clock.fastForward('06:00');
    if (outcome === 'success') {
      await expect(page.getByRole('table')).toBeVisible();
      await expect(page.getByText('오늘 남은 AI 사용 횟수 29회')).toBeVisible();
    } else {
      await expect(
        page.getByText(
          outcome === 'AI_QUOTA_EXCEEDED'
            ? '오늘의 AI 사용 한도를 모두 사용했습니다.'
            : '분석을 완료하지 못했습니다.',
        ),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: '경험 직접 선택' }),
      ).toBeEnabled();
    }
    expect(state.runs).toBe(1);
  });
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
  await expect(selection).toBeFocused();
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
  await page.getByRole('button', { name: '선택한 경험 1개 확인' }).click();
  await expect(page.getByRole('region', { name: '선택한 경험' })).toBeFocused();
  await expect(page).toHaveURL(path);
});

test('분석 중 지원함을 다녀와도 같은 지원 건은 다시 실행할 수 없다', async ({
  page,
}) => {
  const state = await setup(page);
  const pending = Promise.withResolvers<void>();
  state.waitForRun = pending.promise;
  await page.goto(path);
  await page.getByRole('button', { name: '역량 분석 시작' }).click();
  try {
    await expect.poll(() => state.runs).toBe(1);
    await page
      .getByRole('link', { name: '지원함', exact: true })
      .first()
      .click();
    await expect(page).toHaveURL('/applications');
    await page.goBack();
    await expect(page).toHaveURL(path);
    await expect(page.getByRole('button', { name: '분석 중…' })).toBeDisabled();
    await expect(
      page.getByRole('button', { name: '역량 분석 시작' }),
    ).toHaveCount(0);
  } finally {
    pending.resolve();
  }
  await expect(page.getByRole('button', { name: '다시 분석' })).toBeEnabled();
  await expect(page.getByRole('table')).toBeVisible();
  expect(state.runs).toBe(1);
});

test('분석 후 변경된 경험 제목을 근거와 직접 선택 목록에 반영한다', async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto(path);
  const start = page.getByRole('button', { name: '역량 분석 시작' });
  await expect(start).toBeVisible();
  const title = '수정한 검색 경험';
  state.experiences = [{ ...exp, title }];
  const previous = state.queries;
  await start.click();
  await expect(page.getByText('근거 경험 · ' + title)).toBeVisible();
  await page.getByRole('button', { name: '경험 직접 선택' }).click();
  await expect(
    page.getByRole('dialog').getByRole('checkbox', { name: title }),
  ).toBeVisible();
  expect(state.queries).toBe(previous + 1);
});

test('마지막 경험이 삭제되면 다시 조회하고 경험 등록 후 돌아올 경로를 전달한다', async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto(path);
  const start = page.getByRole('button', { name: '역량 분석 시작' });
  await expect(start).toBeVisible();
  state.runError = 'VALIDATION_ERROR';
  state.validationField = 'experiences';
  state.experiences = [];
  await start.click();
  await page.getByRole('button', { name: '경험 등록' }).click();
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === '/experiences/new' &&
      url.searchParams.get('returnTo') === path,
  );
  state.experiences = [{ ...exp, id: '16ebcd7c-a9f6-4695-87c0-000000000025' }];
  await page.goBack();
  await expect(start).toBeEnabled();
  await expect(page.getByText('분석을 완료하지 못했습니다.')).toHaveCount(0);
  expect(state.runs).toBe(1);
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

test('다른 기기에서 바뀐 공고도 분석 실패 후에는 안내를 유지하고 이후 수정 시 해제한다', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-12-29T08:00:00Z') });
  const state = await setup(page);
  state.runError = 'VALIDATION_ERROR';
  await page.goto(path);
  const start = page.getByRole('button', { name: '역량 분석 시작' });
  await expect(start).toBeVisible();
  // The screen holds v1 while the server already analyzes v2.
  state.jobUpdatedAt = '2026-12-29T08:00:00Z';
  await start.click();
  await expect(
    page.getByText('공고의 요구 역량을 판단하기 어려워요.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: '공고 수정' })).toBeVisible();
  await expect(page.getByText('종합 적합도')).toHaveCount(0);
  await remountGap(page, state);
  await expect(page.getByRole('button', { name: '공고 수정' })).toBeVisible();
  state.jobUpdatedAt = '2026-12-29T10:00:00Z';
  await remountGap(page, state);
  await expect(page.getByRole('button', { name: '공고 수정' })).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: '역량 분석 시작' }),
  ).toBeEnabled();
  await expect(page.getByText('분석을 완료하지 못했습니다.')).toHaveCount(0);
  expect(state.runs).toBe(1);
});

for (const recovery of ['다시 불러오기', '화면 재진입']) {
  test(`공고 검증 직후 조회가 실패하면 ${recovery} 후 공고를 수정했을 때만 안내가 사라진다`, async ({
    page,
  }) => {
    await page.clock.install({ time: new Date('2026-12-29T08:00:00Z') });
    const state = await setup(page);
    await page.goto(path);
    const start = page.getByRole('button', { name: '역량 분석 시작' });
    await expect(start).toBeVisible();
    state.runError = 'VALIDATION_ERROR';
    state.readError = 'INTERNAL_SERVER_ERROR';
    await start.click();
    const edit = page.getByRole('button', { name: '공고 수정' });
    await expect(edit).toBeVisible();
    const retry = page.getByRole('button', { name: '다시 불러오기' });
    await expect(retry).toBeVisible();
    state.jobUpdatedAt = '2026-12-29T08:00:00Z';
    state.readError = '';
    if (recovery === '다시 불러오기') await retry.click();
    else await remountGap(page, state);
    await expect(retry).toHaveCount(0);
    await expect(edit).toBeVisible();
    await remountGap(page, state);
    await expect(edit).toBeVisible();
    state.jobUpdatedAt = '2026-12-30T09:00:00Z';
    state.skills = ['SQL', 'GraphQL'];
    await remountGap(page, state);
    await expect(start).toBeEnabled();
    await expect(edit).toHaveCount(0);
    expect(state.runs).toBe(1);
  });
}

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
  await remountGap(page, state);
  await expect(start).toBeVisible();
  await expect(page.getByText('분석을 완료하지 못했습니다.')).toHaveCount(0);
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

test('KST 자정을 넘겨 동의한 분석은 재개한 날의 잔여 횟수를 유지한다', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-12-29T14:58:00.000Z') });
  const state = await setup(page);
  state.runError = 'AI_CONSENT_REQUIRED';
  await page.goto(path);
  await page.getByRole('button', { name: '역량 분석 시작' }).click();
  const agree = page.getByRole('button', { name: '동의하기' });
  await expect(agree).toBeVisible();
  await page.clock.fastForward('03:00');
  await agree.click();
  const quota = page.getByText('오늘 남은 AI 사용 횟수 29회');
  await expect(quota).toBeVisible();
  await page.clock.fastForward('01:00');
  await expect(quota).toBeVisible();
  expect(state.runs).toBe(2);
});

test('자정 전에 전송한 요청은 응답이 늦어도 전날 잔여 횟수를 표시하지 않는다', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-12-29T14:58:00.000Z') });
  const state = await setup(page);
  const pending = Promise.withResolvers<void>();
  state.waitForRun = pending.promise;
  await page.goto(path);
  await page.getByRole('button', { name: '역량 분석 시작' }).click();
  try {
    await expect.poll(() => state.runs).toBe(1);
    await page.clock.fastForward('03:00');
  } finally {
    pending.resolve();
  }
  await expect(page.getByRole('button', { name: '다시 분석' })).toBeEnabled();
  await expect(page.getByText(/오늘 남은 AI 사용 횟수/)).toHaveCount(0);
  expect(state.runs).toBe(1);
});

test('한도 초과는 서버가 반환한 초기화 시각을 우선한다', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-29T14:58:00.000Z') });
  const state = await setup(page);
  state.runError = 'AI_QUOTA_EXCEEDED';
  state.quotaResetAt = '2026-12-30T15:00:00.000Z';
  await page.goto(path);
  await page.getByRole('button', { name: '역량 분석 시작' }).click();
  const limit = page.getByText('오늘의 AI 사용 한도를 모두 사용했습니다.');
  await expect(limit).toBeVisible();
  await page.clock.fastForward('03:00');
  await expect(limit).toBeVisible();
  expect(state.runs).toBe(1);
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
