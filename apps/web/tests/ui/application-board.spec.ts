import { expect, test } from '@playwright/test';

const preview = '/ui-preview/applications';

test('7개 상태를 5개 열로 묶고 카드 하단 문구를 표시', async ({ page }) => {
  await page.goto(preview);
  const expected = [
    ['관심', 2],
    ['지원 완료', 2],
    ['서류 합격', 1],
    ['면접 진행', 2],
    ['종료', 1],
  ] as const;
  for (const [name, count] of expected) {
    await expect(
      page.getByRole('region', { name }).getByRole('article'),
    ).toHaveCount(count);
  }
  await expect(page.getByText('8건')).toBeVisible();
  const interested = page.getByRole('region', { name: '관심' });
  await expect(interested).toContainText('12.20 서류 마감');
  await expect(interested).toContainText('일정 미정');
  await expect(page.getByRole('region', { name: '지원 완료' })).toContainText(
    '12.09 지원',
  );
  await expect(page.getByRole('region', { name: '종료' })).toContainText(
    '최종 합격 · 12.08',
  );
});

test('빈 화면, 로딩, 오류 상태', async ({ page }) => {
  await page.goto(`${preview}?state=empty`);
  await expect(
    page.getByRole('button', { name: '공고 탐색 (준비 중)' }),
  ).toBeDisabled();
  // 화면이 있는 시작점만 링크로 둔다.
  await expect(
    page.getByRole('link', { name: /개인 공고 등록/ }),
  ).toHaveAttribute('href', '/applications/new');
  await expect(page.getByRole('link', { name: /경험 등록/ })).toHaveAttribute(
    'href',
    '/experiences/new',
  );

  await page.goto(`${preview}?state=loading`);
  await expect(page.getByRole('status')).toContainText(
    '지원 목록을 불러오는 중',
  );

  await page.goto(`${preview}?state=error`);
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    '지원 목록을 불러오지 못했어요',
  );
  await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible();
});
