import { expect, test, corsHeaders, isMeRequest } from './test';
import type { CreateJobPostingInput } from '../../src/gql/graphql';

const exampleUrl = 'https://jobs.example.com/frontend';
const duplicateUrl = exampleUrl + '?utm_source=mail';
const saved: CreateJobPostingInput[] = [];
test.beforeEach(async ({ page }) => {
  saved.length = 0;
  await page.route('**/graphql', async (route) => {
    if (isMeRequest(route)) return route.fallback();
    const headers = {
      ...corsHeaders,
      'access-control-allow-headers': 'content-type,authorization',
    };
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({ headers, status: 204 });
    const { query, variables } = route.request().postDataJSON();
    const fail = (code: string) =>
      route.fulfill({
        headers,
        json: {
          errors: [{ message: '직접 입력해 주세요.', extensions: { code } }],
        },
      });
    const reply = (data: object) => route.fulfill({ headers, json: { data } });
    if (query.includes('query JobViewer'))
      return reply({ me: { role: 'USER' } });
    if (query.includes('mutation ExtractJobUrl')) {
      const duplicate = variables.url === duplicateUrl;
      if (!duplicate && variables.url !== exampleUrl)
        return fail('URL_EXTRACTION_FAILED');
      return reply({
        extractJobPostingUrl: {
          url: variables.url,
          extractedText: '오솔지도 프론트엔드 개발',
          characterCount: 13,
          isDuplicateUrl: duplicate,
          existingApplicationId: duplicate ? 'existing-app' : null,
        },
      });
    }
    if (query.includes('mutation ParseJob')) {
      const text = variables.rawContent;
      if (text === '쿼터 소진 후 원문')
        return route.fulfill({
          headers,
          json: {
            errors: [
              {
                message: '한도 초과',
                extensions: {
                  code: 'AI_QUOTA_EXCEEDED',
                  quotaUsed: 3,
                  quotaLimit: 3,
                  quotaResetAt: '2028-01-12T15:00:00Z',
                },
              },
            ],
          },
        });
      if (text === '직접 입력한 원문') return fail('AI_UPSTREAM_ERROR');
      const deadlineAt = text.includes('2028-11-05')
        ? '2028-11-05T06:30:47.123Z'
        : text.includes('2028-02-29')
          ? await page.evaluate(() => new Date(2028, 1, 29, 18).toISOString())
          : text.includes('2027-02-30')
            ? null
            : '2027-01-20T09:00:00.000Z';
      return reply({
        parseJobPosting: {
          draft: {
            companyName: '오솔지도',
            positionTitle: '개발자',
            roleCategory: 'DEV',
            requiredSkills: ['React', 'TypeScript'],
            mainTasks: ['지도 개발', '백엔드: 주소 관리', '새 기능 개발'],
            qualifications: ['협업 경험'],
            preferredQualifications: [],
            deadlineAt,
          },
          isDuplicateUrl: false,
          existingApplicationId: null,
          remainingAiQuota: 29,
        },
      });
    }
    if (query.includes('mutation CreateJob')) {
      saved.push(variables.input);
      return reply({ createJobPosting: { id: 'application-' + saved.length } });
    }
    return route.fallback();
  });
  await page.goto('/applications/new');
  await expect(page.getByRole('heading', { name: '공고 등록' })).toBeVisible();
});

test('사용 한도와 한국 시간 초기화 시각을 표시하고 직접 입력할 원문을 보존한다', async ({
  page,
}) => {
  await page.getByRole('button', { name: '본문 붙여넣기' }).click();
  await page
    .getByRole('textbox', { name: '공고 본문' })
    .fill('쿼터 소진 후 원문');
  await page.getByRole('checkbox', { name: /외부 AI/ }).check();
  await page.getByRole('button', { name: 'AI 분석하기' }).click();
  await expect(
    page.getByText(/3\/3회.*1월 13일.*00:00.*한국 시간/),
  ).toBeVisible();
  await expect(page.getByRole('textbox', { name: '공고 본문' })).toHaveValue(
    '쿼터 소진 후 원문',
  );
  await expect(page.getByRole('textbox', { name: '기업명' })).toBeEditable();
});

test('공고 분석은 동의 후 진행하고 검수한 값만 저장한다', async ({ page }) => {
  await page.getByRole('textbox', { name: '채용 공고 URL' }).fill(exampleUrl);
  await page.getByRole('button', { name: '공고 불러오기' }).click();
  const parse = page.getByRole('button', { name: 'AI 분석하기' });
  await expect(parse).toBeDisabled();
  await page.getByRole('checkbox', { name: /외부 AI/ }).check();
  await parse.click();
  const company = page.getByRole('textbox', { name: '기업명' });
  await expect(company).toHaveValue('오솔지도');
  await expect(page.getByRole('textbox', { name: '요구 기술' })).toHaveValue(
    'React\nTypeScript',
  );
  await company.fill('수정한 회사');
  await page.getByRole('button', { name: '입력으로 돌아가기' }).click();
  await page.getByRole('button', { name: '계속 검수하기' }).click();
  await expect(company).toHaveValue('수정한 회사');
  await page.getByRole('button', { name: '검수 완료 및 저장' }).click();
  await expect(
    page.getByRole('heading', { name: /수정한 회사/ }),
  ).toBeVisible();
  const jobs = saved;
  expect(jobs).toHaveLength(1);
  expect(jobs[0]).toMatchObject({
    companyName: '수정한 회사',
    roleCategory: 'DEV',
    requiredSkills: ['React', 'TypeScript'],
  });
});

test('중복 URL에서 기존 건을 안내하고 사용자가 새 등록을 선택할 때만 저장한다', async ({
  page,
}) => {
  await page.getByRole('textbox', { name: '채용 공고 URL' }).fill(duplicateUrl);
  await page.getByRole('button', { name: '공고 불러오기' }).click();
  const existing = page.getByRole('link', { name: '기존 지원 건 보기' });
  await expect(existing).toHaveAttribute('href', '/applications/existing-app');
  await page.getByRole('button', { name: '수동 등록' }).click();
  await expect(existing).toHaveAttribute('href', '/applications/existing-app');
  await page.getByRole('textbox', { name: '기업명' }).fill('새 기업');
  await page.getByRole('textbox', { name: '포지션' }).fill('기획자');
  await page.getByRole('combobox').click();
  await page.getByRole('option', { name: '기획 · PM' }).click();
  expect(saved).toHaveLength(0);
  await page
    .getByRole('button', { name: '기존 건 유지하고 새로 등록' })
    .click();
  await expect(page.getByRole('heading', { name: '검수 완료' })).toBeVisible();
  expect(saved).toMatchObject([
    { sourceUrl: duplicateUrl, companyName: '새 기업' },
  ]);
});

test('URL 실패 후 본문을 유지하며 누락된 직군을 임의로 지정하지 않는다', async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await page
    .getByRole('textbox', { name: '채용 공고 URL' })
    .fill('https://jobs.example/other');
  await button('공고 불러오기').click();
  const body = page.getByRole('textbox', { name: '공고 본문' });
  await body.fill('직접 입력한 원문');
  await page.getByRole('checkbox', { name: /외부 AI/ }).check();
  await button('AI 분석하기').click();
  await expect(page.getByRole('textbox', { name: '원문 URL' })).toHaveValue('');
  await button('검수 완료 및 저장').click();
  await expect(page.getByText('직군을 선택해 주세요.')).toBeVisible();
  await button('입력으로 돌아가기').click();
  await button('나가기').click();
  await expect(body).toHaveValue('직접 입력한 원문');
  await button('수동 등록').click();
  await page.getByRole('textbox', { name: '기업명' }).fill('새 회사');
  await page.getByRole('textbox', { name: '포지션' }).fill('서비스 기획자');
  await page.getByRole('combobox').click();
  await page.getByRole('option', { name: '기획 · PM' }).click();
  await button('검수 완료 및 저장').click();
  await expect(page.getByRole('heading', { name: /새 회사/ })).toBeVisible();
});

test('URL 실패 후 선택한 주소와 콜론이 포함된 업무를 보존하고 잘못된 날짜를 저장하지 않는다', async ({
  page,
}) => {
  const url = 'https://jobs.example/7';
  const body = [
    '기업명: 예시회사',
    '포지션: 개발자',
    '주요 업무',
    '- 지도 개발',
    '- 백엔드: 주소 관리',
    '- 새 기능 개발',
    '자격 요건: 협업 경험',
    '마감일: 2027-02-30 18:00',
  ].join('\n');
  await page.getByRole('textbox', { name: '채용 공고 URL' }).fill(url);
  await page.getByRole('button', { name: '공고 불러오기' }).click();
  await page.getByRole('checkbox', { name: /입력한 URL/ }).check();
  await page.getByRole('textbox', { name: '공고 본문' }).fill(body);
  await page.getByRole('button', { name: 'URL 입력' }).click();
  await page.getByRole('button', { name: '본문 붙여넣기' }).click();
  await expect(
    page.getByRole('checkbox', { name: /입력한 URL/ }),
  ).toBeChecked();
  await page.getByRole('checkbox', { name: /외부 AI/ }).check();
  await page.getByRole('button', { name: 'AI 분석하기' }).click();
  await expect(page.getByRole('textbox', { name: '원문 URL' })).toHaveValue(
    url,
  );
  await expect(page.getByRole('textbox', { name: '주요 업무' })).toHaveValue(
    '지도 개발\n백엔드: 주소 관리\n새 기능 개발',
  );
  await expect(page.getByRole('textbox', { name: '자격 요건' })).toHaveValue(
    '협업 경험',
  );
  await expect(page.getByLabel('마감 일시 (선택)')).toHaveValue('');
  await page.getByRole('button', { name: '검수 완료 및 저장' }).click();
  await expect(page.getByRole('heading', { name: '검수 완료' })).toBeVisible();
  const jobs = saved;
  expect(jobs).toMatchObject([
    { rawContent: body, sourceUrl: url, deadlineAt: null },
  ]);
});

test('마감 일시 일부만 입력하면 저장을 막고 수정 후 다시 저장한다', async ({
  page,
}) => {
  await page.getByRole('textbox', { name: '채용 공고 URL' }).fill(exampleUrl);
  await page.getByRole('button', { name: '공고 불러오기' }).click();
  await page.getByRole('checkbox', { name: /외부 AI/ }).check();
  await page.getByRole('button', { name: 'AI 분석하기' }).click();
  const deadline = page.getByLabel('마감 일시 (선택)');
  await deadline.press('Backspace');
  expect(
    await deadline.evaluate((el: HTMLInputElement) => el.validity.badInput),
  ).toBe(true);
  const save = page.getByRole('button', { name: '검수 완료 및 저장' });
  await save.click();
  await expect(deadline).toHaveAttribute('aria-invalid', 'true');
  await expect(deadline).toBeFocused();
  await deadline.fill('2028-02-29T12:00');
  await save.click();
  await expect(page.getByRole('heading', { name: '검수 완료' })).toBeVisible();
});

for (const legacy of [false, true]) {
  for (const direction of ['back', 'forward'] as const) {
    test(`검수 중 기록 이동(${direction}, ${legacy ? 'History' : 'Navigation'})을 취소하면 입력을 보존하고 확인하면 목적지로 이동한다`, async ({
      page,
    }) => {
      if (legacy) {
        await page.addInitScript(() =>
          Object.defineProperty(window, 'navigation', { value: undefined }),
        );
        await page.reload();
        await expect(
          page.getByRole('heading', { name: '공고 등록' }),
        ).toBeVisible();
      }
      await page.evaluate(() => {
        history.pushState(null, '', '?step=review');
        history.pushState(null, '', '?step=next');
        history.back();
      });
      await expect(page).toHaveURL(/\?step=review$/);
      const length = await page.evaluate(() => history.length);
      await page.getByRole('button', { name: '수동 등록' }).click();
      const company = page.getByRole('textbox', { name: '기업명' });
      await company.fill('검수 중인 회사');
      // Browser history traversals only complete once the user allows navigation.
      const move = () =>
        direction === 'back' ? page.goBack() : page.goForward();
      const first = move();
      await page
        .getByRole('button', { name: '계속 검수하기' })
        .click({ timeout: 4000 });
      await expect(page).toHaveURL(/\?step=review$/);
      await expect(company).toHaveValue('검수 중인 회사');
      expect(await page.evaluate(() => history.length)).toBe(length);
      const second = move();
      await page
        .getByRole('button', { name: '나가기', exact: true })
        .click({ timeout: 4000 });
      await Promise.all([first, second]);
      await expect(page).toHaveURL(
        direction === 'back' ? /\/applications\/new$/ : /\?step=next$/,
      );
      await expect(
        page.getByRole('heading', { name: '공고 등록' }),
      ).toBeVisible();
    });
  }
}

test('윤년 마감 일시는 기기 시간대 기준으로 검수하고 저장한다', async ({
  page,
}) => {
  await page.getByRole('button', { name: '본문 붙여넣기' }).click();
  await page
    .getByRole('textbox', { name: '공고 본문' })
    .fill('기업명: 예시회사\n포지션: 개발자\n마감일: 2028-02-29 18:00');
  await page.getByRole('checkbox', { name: /외부 AI/ }).check();
  await page.getByRole('button', { name: 'AI 분석하기' }).click();
  await expect(page.getByLabel('마감 일시 (선택)')).toHaveValue(
    '2028-02-29T18:00',
  );
  await page.getByRole('button', { name: '검수 완료 및 저장' }).click();
  await expect(page.getByRole('heading', { name: '검수 완료' })).toBeVisible();
  expect(saved[0].deadlineAt).toBe(
    await page.evaluate(() => new Date(2028, 1, 29, 18).toISOString()),
  );
});

for (const method of ['URL', '붙여넣기']) {
  test(`${method} 본문은 자르지 않고 15,000자로 줄이면 분석할 수 있다`, async ({
    page,
  }) => {
    if (method === 'URL') {
      await page
        .getByRole('textbox', { name: '채용 공고 URL' })
        .fill(exampleUrl);
      await page.getByRole('button', { name: '공고 불러오기' }).click();
    } else {
      await page.getByRole('button', { name: '본문 붙여넣기' }).click();
    }
    const body = page.getByRole('textbox', { name: '공고 본문' });
    const parse = page.getByRole('button', { name: 'AI 분석하기' });
    const limit = '가'.repeat(14998) + '🍋';
    await body.fill(limit + '끝');
    await page.getByRole('checkbox', { name: /외부 AI/ }).check();
    await expect(body).toHaveValue(limit + '끝');
    await expect(page.getByText(/본문을 15,000자 이내로/)).toBeVisible();
    await expect(parse).toBeDisabled();
    await body.fill(limit);
    await expect(parse).toBeEnabled();
    await parse.click();
    await expect(
      page.getByRole('heading', { name: '공고 검수' }),
    ).toBeVisible();
    await expect(body).toHaveValue(limit);
  });
}

test('같은 저장을 연속 요청해도 한 번 저장하고 별도 등록은 허용한다', async ({
  page,
}) => {
  for (let attempt = 1; attempt <= 2; attempt++) {
    await page.getByRole('textbox', { name: '채용 공고 URL' }).fill(exampleUrl);
    await page.getByRole('button', { name: '공고 불러오기' }).click();
    await page.getByRole('checkbox', { name: /외부 AI/ }).check();
    await page.getByRole('button', { name: 'AI 분석하기' }).click();
    await page
      .getByRole('button', { name: '검수 완료 및 저장' })
      .evaluate((button) => {
        const form = button.closest('form')!;
        form.requestSubmit();
        form.requestSubmit();
      });
    await expect(
      page.getByRole('heading', { name: '검수 완료' }),
    ).toBeVisible();
    expect(saved).toHaveLength(attempt);
    expect(new Set(saved.map((input) => input.clientRequestId)).size).toBe(
      attempt,
    );
    await page.getByRole('button', { name: '다른 공고 등록' }).click();
  }
});

test('작은 화면에서 공고 검수 입력란이 잘리지 않는다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: '수동 등록' }).click();
  await expect(page.getByRole('textbox', { name: '기업명' })).toBeVisible();
  expect(
    await page
      .getByRole('main')
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
});

test('저장 실패 시 같은 내용만 같은 키로 재전송한다', async ({ page }) => {
  const requests: string[] = [];
  await page.route('**/graphql', async (route) => {
    if (!route.request().postData()?.includes('mutation CreateJob'))
      return route.fallback();
    requests.push(
      route.request().postDataJSON().variables.input.clientRequestId,
    );
    if (requests.length === 4) return route.fallback();
    return route.fulfill({ headers: corsHeaders, status: 503, body: 'error' });
  });
  await page.getByRole('textbox', { name: '채용 공고 URL' }).fill(exampleUrl);
  await page.getByRole('button', { name: '공고 불러오기' }).click();
  await page.getByRole('checkbox', { name: /외부 AI/ }).check();
  await page.getByRole('button', { name: 'AI 분석하기' }).click();
  const save = page.getByRole('button', { name: '검수 완료 및 저장' });
  for (let i = 0; i < 2; i++) {
    await save.click();
    await expect.poll(() => requests.length).toBe(i + 1);
    await expect(page.getByText(/저장 결과를 확인하지/)).toBeVisible();
  }
  const company = page.getByRole('textbox', { name: '기업명' });
  await company.fill('변경 후');
  await company.fill('오솔지도  ');
  await save.click();
  await expect(page.getByText(/저장 결과를 확인하지/)).toBeVisible();
  await company.fill('변경 후');
  await save.click();
  await expect(page.getByRole('heading', { name: '검수 완료' })).toBeVisible();
  expect(requests[1]).toBe(requests[0]);
  expect(requests[2]).toBe(requests[0]);
  expect(requests[3]).not.toBe(requests[0]);
});

test.describe('일광 절약 시간 종료 시각', () => {
  test.use({ timezoneId: 'America/New_York' });
  test('다른 항목만 편집하면 중복되는 현지 시각의 원래 초와 오프셋을 보존한다', async ({
    page,
  }) => {
    await page.getByRole('button', { name: '본문 붙여넣기' }).click();
    await page
      .getByRole('textbox', { name: '공고 본문' })
      .fill('2028-11-05 마감');
    await page.getByRole('checkbox', { name: /외부 AI/ }).check();
    await page.getByRole('button', { name: 'AI 분석하기' }).click();
    await expect(page.getByLabel('마감 일시 (선택)')).toHaveValue(
      '2028-11-05T01:30',
    );
    await page.getByRole('textbox', { name: '기업명' }).fill('변경한 회사');
    await page.getByRole('button', { name: '검수 완료 및 저장' }).click();
    await expect(
      page.getByRole('heading', { name: '검수 완료' }),
    ).toBeVisible();
    expect(saved[0].deadlineAt).toBe('2028-11-05T06:30:47.123Z');
  });
});

test('동의하면 원문과 URL을 바꾸지 않고 같은 분석을 이어서 한다', async ({
  page,
}) => {
  const attempts: unknown[] = [];
  const versions: unknown[] = [];
  await page.route('**/graphql', async (route) => {
    const body = route.request().postData() ?? '';
    if (body.includes('mutation GrantAiConsent')) {
      versions.push(route.request().postDataJSON().variables.version);
      return route.fulfill({
        headers: corsHeaders,
        json: { data: { grantAiConsent: { id: 'u1' } } },
      });
    }
    if (!body.includes('mutation ParseJob')) return route.fallback();
    attempts.push(route.request().postDataJSON().variables);
    if (attempts.length > 1) return route.fallback();
    return route.fulfill({
      headers: corsHeaders,
      json: {
        errors: [
          { message: '동의 필요', extensions: { code: 'AI_CONSENT_REQUIRED' } },
        ],
      },
    });
  });
  await page.getByRole('textbox', { name: '채용 공고 URL' }).fill(exampleUrl);
  await page.getByRole('button', { name: '공고 불러오기' }).click();
  await page.getByRole('checkbox', { name: /외부 AI/ }).check();
  await page.getByRole('button', { name: 'AI 분석하기' }).click();
  await page
    .getByRole('dialog', { name: '외부 AI 이용 동의' })
    .getByRole('button', { name: '동의하기' })
    .click();
  await expect(page.getByRole('textbox', { name: '기업명' })).toHaveValue(
    '오솔지도',
  );
  expect(versions).toEqual(['v1']);
  expect(attempts).toEqual(
    Array(2).fill({
      rawContent: '오솔지도 프론트엔드 개발',
      sourceUrl: exampleUrl,
    }),
  );
});
