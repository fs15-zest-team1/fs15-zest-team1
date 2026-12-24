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
  await page.getByRole('checkbox').check();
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
  await page.getByRole('checkbox').check();
  await button('AI 분석하기').click();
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
