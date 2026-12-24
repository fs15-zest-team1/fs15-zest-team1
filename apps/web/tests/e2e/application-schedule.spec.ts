import { expect, test } from './fixtures';

/** 오늘(KST)부터 days일 뒤의 YYYY-MM-DD. */
function kstDateAfter(days: number) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(
    Date.now() + days * 24 * 60 * 60 * 1000,
  );
}

test('전형 일정을 등록하면 내 일정에 보인다', async ({ page, account }) => {
  const [target] = account.applications;

  await page.goto(`/applications/${target.id}/schedules`);
  await page.getByRole('button', { name: '일정 등록' }).click();
  const dialog = page.getByRole('dialog', { name: '전형 일정 등록' });
  await dialog.getByRole('combobox', { name: '일정 유형' }).click();
  await page.getByRole('option', { name: '1차 면접' }).click();
  await dialog.getByRole('textbox', { name: '일정 이름' }).fill('직무 면접');
  await dialog.getByLabel('날짜', { exact: true }).fill(kstDateAfter(3));
  await dialog.getByLabel('시간').fill('14:00');
  await dialog.getByRole('button', { name: '저장' }).click();
  await expect(dialog).toBeHidden();

  await page.reload();
  const upcoming = page.getByRole('region', { name: '다가오는 일정' });
  await expect(upcoming.getByRole('listitem')).toContainText('직무 면접');
  await expect(upcoming.getByRole('listitem')).toContainText('14:00');

  await page.getByRole('link', { name: '내 일정에서 보기' }).click();
  await expect(page).toHaveURL('/calendar');
  const item = upcoming.getByRole('listitem');
  await expect(item).toHaveCount(1);
  await expect(item).toContainText('직무 면접');
  await expect(item).toContainText('14:00');
  await expect(item).toContainText(target.companyName);
  await expect(item).toContainText('D-3');
});
