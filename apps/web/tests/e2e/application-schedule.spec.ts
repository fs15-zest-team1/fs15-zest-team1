import { expect, test } from './fixtures';

/** now(KST)부터 days일 뒤의 YYYY-MM-DD. */
function kstDateAfter(now: Date, days: number) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(
    now.getTime() + days * 24 * 60 * 60 * 1000,
  );
}

test('전형 일정을 등록하면 내 일정에 보인다', async ({ page, account }) => {
  const [target] = account.applications;
  // 실행 중 자정이 지나도 D-day가 같도록 브라우저의 현재 시각을 고정한다.
  const now = new Date();
  await page.clock.setFixedTime(now);

  await page.goto(`/applications/${target.id}/schedules`);
  await page.getByRole('button', { name: '일정 등록' }).click();
  const dialog = page.getByRole('dialog', { name: '전형 일정 등록' });
  await dialog.getByRole('combobox', { name: '일정 유형' }).click();
  await page.getByRole('option', { name: '1차 면접' }).click();
  await dialog.getByRole('textbox', { name: '일정 이름' }).fill('직무 면접');
  await dialog.getByLabel('날짜', { exact: true }).fill(kstDateAfter(now, 3));
  await dialog.getByLabel('시간').fill('14:00');
  await dialog.getByRole('button', { name: '저장' }).click();
  await expect(dialog).toBeHidden();

  await page.reload();
  const upcoming = page.getByRole('region', { name: '다가오는 일정' });
  await expect(upcoming.getByRole('listitem')).toContainText('직무 면접');
  await expect(upcoming.getByRole('listitem')).toContainText('14:00');

  // 목록에는 일정 유형이 보이지 않아 편집 창에서 저장된 값을 확인한다.
  await page.getByRole('button', { name: '직무 면접 편집' }).click();
  const editDialog = page.getByRole('dialog', { name: '전형 일정 편집' });
  await expect(
    editDialog.getByRole('combobox', { name: '일정 유형' }),
  ).toContainText('1차 면접');
  await editDialog.getByRole('button', { name: '취소' }).click();
  await expect(editDialog).toBeHidden();

  await page.getByRole('link', { name: '내 일정에서 보기' }).click();
  await expect(page).toHaveURL('/calendar');
  const item = upcoming.getByRole('listitem');
  await expect(item).toHaveCount(1);
  await expect(item).toContainText('직무 면접');
  await expect(item).toContainText('14:00');
  await expect(item).toContainText(target.companyName);
  await expect(item).toContainText('D-3');
});
