import { expect, test } from '@playwright/test';

const preview = '/ui-preview/application-schedules';

test('세 구역으로 나누고 자동 일정은 편집할 수 없다', async ({ page }) => {
  await page.goto(preview);
  await expect(
    page.getByRole('region', { name: '다가오는 일정' }),
  ).toContainText('2026.12.16 (수) 14:00');
  await expect(page.getByRole('region', { name: '일시 미정' })).toContainText(
    '결과 발표',
  );
  const past = page.getByRole('region', { name: '지난 일정' });
  await expect(past).toContainText('개인 공고에서 연동');
  await expect(past.getByRole('button')).toHaveCount(0);
});

test('필수값을 확인하고 날짜 없이 등록한다', async ({ page }) => {
  await page.goto(preview);
  await page.getByRole('button', { name: '일정 등록' }).click();
  await page.getByRole('button', { name: '저장' }).click();
  await expect(page.getByText('일정 유형을 선택해 주세요.')).toBeVisible();
  await expect(page.getByText('일정 이름을 입력해 주세요.')).toBeVisible();

  await page.getByRole('combobox', { name: /일정 유형/ }).click();
  await page.getByRole('option', { name: '코딩테스트' }).click();
  await page.getByRole('textbox', { name: /일정 이름/ }).fill('온라인 코테');
  await page.getByRole('button', { name: '저장' }).click();
  await expect(page.getByRole('region', { name: '일시 미정' })).toContainText(
    '온라인 코테',
  );
});

test('달력에서 날짜를 바꾸고 일정을 삭제한다', async ({ page }) => {
  await page.goto(preview);
  await page.getByRole('button', { name: '1차 직무 면접 편집' }).click();
  await page.getByRole('button', { name: '12월 17일' }).click();
  await page.getByRole('button', { name: '저장' }).click();
  const upcoming = page.getByRole('region', { name: '다가오는 일정' });
  await expect(upcoming).toContainText('2026.12.17 (목) 14:00');

  await page.getByRole('button', { name: '1차 직무 면접 편집' }).click();
  await page.getByRole('button', { name: '일정 삭제' }).click();
  await page.getByRole('button', { name: '삭제', exact: true }).click();
  await expect(upcoming).toContainText('다가오는 일정이 없어요.');
});

test('저장에 실패하면 입력을 유지한다', async ({ page }) => {
  await page.goto(`${preview}?state=fail`);
  await page.getByRole('button', { name: '1차 직무 면접 편집' }).click();
  await page.getByRole('textbox', { name: /일정 이름/ }).fill('바꾼 이름');
  await page.getByRole('button', { name: '저장' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText(
    '저장하지 못했어요.',
  );
  await expect(page.getByRole('textbox', { name: /일정 이름/ })).toHaveValue(
    '바꾼 이름',
  );
});

test('종료된 지원 건은 다음 전형의 D-day를 숨긴다', async ({ page }) => {
  const next = page.getByRole('complementary', { name: '다음 전형' });
  await page.goto(preview);
  await expect(next).toContainText(/D-\d+/);

  await page.goto(`${preview}?state=closed`);
  await expect(next).toContainText('1차 직무 면접');
  await expect(next).not.toContainText(/D-(\d+|DAY)/);
});
