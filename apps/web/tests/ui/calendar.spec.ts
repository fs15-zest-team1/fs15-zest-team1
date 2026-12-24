import { expect, test } from '@playwright/test';

const preview = '/ui-preview/calendar';

test('다가오는 3건, 일시 미정, 지난 일정과 월 이동', async ({ page }) => {
  await page.goto(preview);
  await expect(
    page.getByRole('heading', { name: '2026년 12월' }),
  ).toBeVisible();

  const upcoming = page.getByRole('region', { name: '다가오는 일정' });
  await expect(upcoming.getByRole('listitem')).toHaveCount(3);
  await expect(upcoming.getByRole('listitem').first()).toContainText(
    '12.16 (수) 14:00',
  );
  await expect(upcoming.getByRole('listitem').first()).toContainText('D-4');
  await expect(
    upcoming.getByRole('link', { name: '선택 일정의 지원 건 열기' }),
  ).toHaveAttribute('href', '/applications/application-2');

  await upcoming.getByRole('button', { name: /기술 면접/ }).click();
  await expect(
    upcoming.getByRole('link', { name: '선택 일정의 지원 건 열기' }),
  ).toHaveAttribute('href', '/applications/application-3');

  const undecided = page.getByRole('region', { name: '일시 미정' });
  await expect(undecided).toContainText('결과 발표');
  await expect(
    undecided.getByRole('link', { name: '지원 건 일정' }),
  ).toHaveAttribute('href', '/applications/application-7/schedules');
  await expect(
    page.getByText('지난 일정 12.08 모노랩 서류 마감'),
  ).toBeVisible();

  await page.getByRole('button', { name: /^12월 18일, 일정 1개/ }).click();
  await expect(
    page.getByRole('region', { name: '12월 18일 금요일 · 일정 1개' }),
  ).toContainText('플로우스텝');

  await page.getByRole('button', { name: '다음 달' }).click();
  await expect(page.getByRole('heading', { name: '2027년 1월' })).toBeVisible();
});

test('일정 없음, 로딩, 오류 상태', async ({ page }) => {
  await page.goto(`${preview}?state=empty`);
  await expect(page.getByText('다가오는 일정이 없어요.')).toBeVisible();
  await expect(page.getByText('일시 미정 일정이 없어요.')).toBeVisible();

  await page.goto(`${preview}?state=loading`);
  await expect(page.getByRole('status')).toContainText('일정을 불러오는 중');

  await page.goto(`${preview}?state=error`);
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    '일정을 불러오지 못했어요',
  );
});
