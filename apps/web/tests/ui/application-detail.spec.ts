import { expect, test } from '@playwright/test';

const preview = '/ui-preview/application-detail';

test('허용된 상태만 고를 수 있고 종료는 한 번 더 확인한다', async ({
  page,
}) => {
  await page.goto(preview);
  await page.getByRole('button', { name: '상태 변경' }).click();
  await page.getByRole('combobox', { name: /변경할 상태/ }).click();
  await expect(page.getByRole('option')).toHaveText([
    '최종 합격',
    '불합격',
    '지원 철회',
  ]);
  await page.getByRole('option', { name: '불합격' }).click();
  await page.getByRole('button', { name: '변경', exact: true }).click();
  await page.getByRole('button', { name: '종료 상태로 변경' }).click();

  await expect(page.getByText('종료된 지원 건이에요.')).toBeVisible();
  await expect(page.getByRole('button', { name: '일정 등록' })).toHaveCount(0);

  await page.getByRole('button', { name: '상태 정정' }).click();
  await expect(
    page.getByRole('combobox', { name: /변경할 상태/ }),
  ).toContainText('면접 진행');
});

test('메모를 남긴다', async ({ page }) => {
  await page.goto(preview);
  await page.getByRole('button', { name: '메모 남기기' }).click();
  await page.getByRole('textbox', { name: '메모' }).fill('포트폴리오 보완');
  await page.getByRole('button', { name: '저장' }).click();
  await expect(page.getByText('포트폴리오 보완')).toBeVisible();
});
