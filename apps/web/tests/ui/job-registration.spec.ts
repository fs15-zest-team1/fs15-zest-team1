import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/applications/new');
  await expect(page.getByRole('heading', { name: '공고 등록' })).toBeVisible();
});

test('예시 공고 분석은 동의 후 진행하고 검수한 값만 모의 저장한다', async ({
  page,
}) => {
  await page.getByRole('button', { name: '예시 채우기' }).click();
  await page.getByRole('button', { name: '공고 불러오기' }).click();
  const parse = page.getByRole('button', { name: 'AI 분석하기' });
  await expect(parse).toBeDisabled();
  await page.getByRole('checkbox', { name: /AI 분석에 동의/ }).check();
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
  await page.getByRole('button', { name: '검수 완료 및 모의 저장' }).click();
  await expect(
    page.getByRole('heading', { name: /수정한 회사/ }),
  ).toBeVisible();
  const jobs = await page.evaluate(() =>
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith('zest:dev:review:'))
      .map((k) => JSON.parse(sessionStorage.getItem(k)!)),
  );
  expect(jobs).toHaveLength(1);
  expect(jobs[0]).toMatchObject({
    companyName: '수정한 회사',
    roleCategory: 'DEV',
    requiredSkills: ['React', 'TypeScript'],
  });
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
  await page.getByRole('checkbox', { name: /AI 분석에 동의/ }).check();
  await button('AI 분석하기').click();
  await expect(page.getByRole('textbox', { name: '원문 URL' })).toHaveValue('');
  await button('검수 완료 및 모의 저장').click();
  await expect(page.getByText('직군을 선택해 주세요.')).toBeVisible();
  await button('입력으로 돌아가기').click();
  await button('나가기').click();
  await expect(body).toHaveValue('직접 입력한 원문');
  await button('수동 등록').click();
  await page.getByRole('textbox', { name: '기업명' }).fill('새 회사');
  await page.getByRole('textbox', { name: '포지션' }).fill('서비스 기획자');
  await page.getByRole('combobox').click();
  await page.getByRole('option', { name: '기획 · PM' }).click();
  await button('검수 완료 및 모의 저장').click();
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
  await page.getByRole('checkbox', { name: /AI 분석에 동의/ }).check();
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
  await expect(page.getByText(/마감 일시를 확인하지 못해/)).toBeVisible();
  await expect(page.getByLabel('마감 일시 (선택)')).toHaveValue('');
  await page.getByRole('button', { name: '검수 완료 및 모의 저장' }).click();
  await expect(page.getByRole('heading', { name: '검수 완료' })).toBeVisible();
  const jobs = await page.evaluate(() =>
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith('zest:dev:review:'))
      .map((k) => JSON.parse(sessionStorage.getItem(k)!)),
  );
  expect(jobs).toMatchObject([
    { rawContent: body, sourceUrl: url, deadlineAt: null },
  ]);
});

test('마감 일시 일부만 입력하면 저장을 막고 수정 후 다시 저장한다', async ({
  page,
}) => {
  await page.getByRole('button', { name: '예시 채우기' }).click();
  await page.getByRole('button', { name: '공고 불러오기' }).click();
  await page.getByRole('checkbox', { name: /AI 분석에 동의/ }).check();
  await page.getByRole('button', { name: 'AI 분석하기' }).click();
  const deadline = page.getByLabel('마감 일시 (선택)');
  await deadline.press('Backspace');
  expect(
    await deadline.evaluate((el: HTMLInputElement) => el.validity.badInput),
  ).toBe(true);
  const save = page.getByRole('button', { name: '검수 완료 및 모의 저장' });
  await save.click();
  await expect(deadline).toHaveAttribute('aria-invalid', 'true');
  await expect(deadline).toBeFocused();
  await deadline.fill('2028-02-29T12:00');
  await save.click();
  await expect(page.getByRole('heading', { name: '검수 완료' })).toBeVisible();
});

for (const direction of ['back', 'forward'] as const) {
  test(`검수 중 기록 이동(${direction})을 취소하면 입력을 보존하고 확인하면 목적지로 이동한다`, async ({
    page,
  }) => {
    await page.evaluate(() => {
      history.pushState(null, '', '?step=review');
      history.pushState(null, '', '?step=next');
      history.back();
    });
    await expect(page).toHaveURL(/\?step=review$/);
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

test('윤년 마감 일시는 기기 시간대 기준으로 검수하고 저장한다', async ({
  page,
}) => {
  await page.getByRole('button', { name: '본문 붙여넣기' }).click();
  await page
    .getByRole('textbox', { name: '공고 본문' })
    .fill('기업명: 예시회사\n포지션: 개발자\n마감일: 2028-02-29 18:00');
  await page.getByRole('checkbox', { name: /AI 분석에 동의/ }).check();
  await page.getByRole('button', { name: 'AI 분석하기' }).click();
  await expect(page.getByLabel('마감 일시 (선택)')).toHaveValue(
    '2028-02-29T18:00',
  );
  await page.getByRole('button', { name: '검수 완료 및 모의 저장' }).click();
  await expect(page.getByRole('heading', { name: '검수 완료' })).toBeVisible();
  const data = await page.evaluate(() => {
    const key = Object.keys(sessionStorage).find((key) =>
      key.startsWith('zest:dev:review:'),
    )!;
    return {
      deadlineAt: JSON.parse(sessionStorage.getItem(key)!).deadlineAt,
      expected: new Date(2028, 1, 29, 18).toISOString(),
    };
  });
  expect(data.deadlineAt).toBe(data.expected);
});

for (const method of ['URL', '붙여넣기']) {
  test(`${method} 본문은 자르지 않고 15,000자로 줄이면 분석할 수 있다`, async ({
    page,
  }) => {
    if (method === 'URL') {
      await page.getByRole('button', { name: '예시 채우기' }).click();
      await page.getByRole('button', { name: '공고 불러오기' }).click();
    } else {
      await page.getByRole('button', { name: '본문 붙여넣기' }).click();
    }
    const body = page.getByRole('textbox', { name: '공고 본문' });
    const parse = page.getByRole('button', { name: 'AI 분석하기' });
    const limit = '가'.repeat(14999) + '🍋';
    await body.fill(limit + '끝');
    await page.getByRole('checkbox', { name: /AI 분석에 동의/ }).check();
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
    await page.getByRole('button', { name: '예시 채우기' }).click();
    await page.getByRole('button', { name: '공고 불러오기' }).click();
    await page.getByRole('checkbox', { name: /AI 분석에 동의/ }).check();
    await page.getByRole('button', { name: 'AI 분석하기' }).click();
    await page
      .getByRole('button', { name: '검수 완료 및 모의 저장' })
      .evaluate((button) => {
        const form = button.closest('form')!;
        form.requestSubmit();
        form.requestSubmit();
      });
    await expect(
      page.getByRole('heading', { name: '검수 완료' }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () =>
          Object.keys(sessionStorage).filter((key) =>
            key.startsWith('zest:dev:review:'),
          ).length,
      ),
    ).toBe(attempt);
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
