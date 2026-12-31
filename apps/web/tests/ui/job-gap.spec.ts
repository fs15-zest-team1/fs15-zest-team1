import { expect, test } from './test';

const path = '/ui-preview/job-gap';

test('6개 축을 점수표로 읽고 우대 요건의 가이드와 선택 경험을 확인한다', async ({
  page,
}) => {
  await page.goto(path);
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(7);
  await expect(
    page.getByRole('row', { name: /문제 정의·분석력/ }),
  ).toContainText('92');
  await page.getByRole('button', { name: '우대', exact: true }).click();
  await expect(page.getByText('디자이너와 협업한 경험')).toHaveCount(0);
  await page.getByText('답변 가이드').click();
  await expect(page.getByText(/주문 완료율을 어떻게/)).toBeVisible();
  await page.getByRole('checkbox', { name: '주문 화면 속도 개선' }).check();
  await page.getByRole('button', { name: '선택한 경험 1개 확인' }).click();
  await expect(
    page.getByText('자소서에 쓸 경험으로 주문 화면 속도 개선 선택'),
  ).toBeVisible();
});

test('종료 시 조회만 가능하고 입력 변경 시 직접 재분석해야 한다', async ({
  page,
}) => {
  await page.goto(path + '?state=closed');
  await expect(page.getByText('종료된 지원 건입니다.')).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.getByRole('button', { name: '다시 분석' })).toHaveCount(0);
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await page.goto(path + '?state=stale');
  const stale = page.getByText(/분석 이후 공고/);
  await expect(stale).toBeVisible();
  await page.getByRole('button', { name: '다시 분석' }).click();
  await expect(stale).toHaveCount(0);
});

test('경험 없음, 공고 보완, 분석 중, 실패 후 직접 선택을 지원한다', async ({
  page,
}) => {
  await page.goto(path + '?state=empty');
  await expect(page.getByRole('button', { name: '경험 등록' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: '역량 분석 시작' }),
  ).toHaveCount(0);
  await page.goto(path + '?state=incomplete');
  await expect(page.getByRole('button', { name: '공고 수정' })).toBeVisible();
  await page.goto(path + '?state=pending');
  await expect(page.getByRole('button', { name: /분석 중/ })).toBeDisabled();
  await page.goto(path + '?state=error');
  await expect(
    page
      .getByRole('main')
      .getByRole('alert')
      .filter({ hasText: '분석을 완료하지 못했습니다.' }),
  ).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('button', { name: '경험 직접 선택' }).click();
  const drawer = page.getByRole('dialog', { name: '경험 직접 선택' });
  await expect(
    drawer.getByRole('button', { name: '경험을 선택하세요' }),
  ).toBeDisabled();
  await drawer.getByRole('checkbox', { name: '신규 고객 인터뷰' }).check();
  await drawer.getByRole('button', { name: '경험 1개 확인' }).press('Enter');
  await expect(
    page.getByText('자소서에 쓸 경험으로 신규 고객 인터뷰 선택'),
  ).toBeVisible();
  await expect(page.getByText('오늘 남은 AI 사용 횟수 29회')).toBeVisible();
  await page.getByRole('button', { name: '다시 시도' }).click();
  await expect(page.getByText('오늘 남은 AI 사용 횟수 28회')).toBeVisible();
});

test('좁은 화면에서도 점수와 추천 경험을 가로 스크롤 없이 볼 수 있다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(path);
  await expect(page.getByRole('heading', { name: '추천 경험' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const main = page.getByRole('main');
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await main.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
  }
  await page.getByRole('button', { name: '필수', exact: true }).click();
  await expect(
    page.getByText('사용자 행동 데이터 기반의 실험 설계'),
  ).toHaveCount(0);
});

test('한도가 없으면 분석 실행을 막고 기존 결과와 직접 선택을 유지한다', async ({
  page,
}) => {
  for (const state of ['quota', 'last']) {
    await page.goto(path + '?state=' + state);
    await expect(
      page.getByText('오늘의 AI 사용 한도를 모두 사용했습니다.'),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: /다시 분석|역량 분석 시작|다시 시도/ }),
    ).toHaveCount(0);
    await expect(page.getByRole('table')).toHaveCount(state === 'last' ? 1 : 0);
    await page.getByRole('button', { name: '경험 직접 선택' }).click();
    const drawer = page.getByRole('dialog');
    await drawer.getByRole('checkbox', { name: '신규 고객 인터뷰' }).check();
    await drawer.getByRole('button', { name: '취소' }).press('Enter');
    await expect(drawer).toHaveCount(0);
    await page.getByRole('button', { name: '경험 직접 선택' }).click();
    await expect(
      drawer.getByRole('checkbox', { name: '신규 고객 인터뷰' }),
    ).not.toBeChecked();
  }
});
test('삭제한 경험을 추천·근거·직접 선택에서 제외한다', async ({ page }) => {
  await page.goto(path + '?state=removed');
  await expect(
    page.getByText('근거 경험 · 주문 화면 속도 개선').first(),
  ).toBeVisible();
  await expect(page.getByText(/공통 UI 컴포넌트 구축/)).toHaveCount(0);
  await page.getByRole('button', { name: '경험 직접 선택' }).click();
  await expect(page.getByRole('dialog').getByRole('checkbox')).toHaveCount(1);
});

test('모바일에서도 여러 경험을 직접 골라 함께 넘긴다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto(path + '?state=quota');
  await page.getByRole('button', { name: '경험 직접 선택' }).click();
  const drawer = page.getByRole('dialog');
  for (const title of ['주문 화면 속도 개선', '신규 고객 인터뷰']) {
    await drawer.getByRole('checkbox', { name: title }).check();
  }
  expect(
    await drawer.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
  // Next's development status badge floats over the bottom of the drawer.
  await drawer
    .getByRole('button', { name: '경험 2개 확인' })
    .click({ position: { x: 18, y: 8 } });
  await expect(
    page.getByText(
      '자소서에 쓸 경험으로 주문 화면 속도 개선, 신규 고객 인터뷰 선택',
    ),
  ).toBeVisible();
});
