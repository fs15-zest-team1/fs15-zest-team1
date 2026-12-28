import { apiURL } from './env';
import { expect, test } from './fixtures';

test('지원함에서 검색해 상세로 들어가 상태를 바꾸면 지원함에도 반영된다', async ({
  page,
  context,
  account,
}) => {
  const [target, other] = account.applications;

  await page.goto('/applications');
  await expect(page.getByText('2건', { exact: true })).toBeVisible();
  // 로그인 갱신을 거치면 처음 넣은 Refresh Token은 새 값으로 교체된다.
  const [cookie] = await context.cookies(`${apiURL}/auth`);
  expect(cookie?.name).toBe('zest_rt');
  expect(cookie?.value).not.toBe(account.refreshToken);

  const search = page.getByRole('searchbox', { name: '기업명·포지션명 검색' });
  await search.fill(target.companyName);
  await expect(page.getByRole('heading', { name: '검색 결과' })).toBeVisible();
  await expect(page.getByText('1건', { exact: true })).toBeVisible();

  const card = page.locator(`a[href="/applications/${target.id}"]`);
  await expect(page.getByRole('main')).toContainText(target.companyName);
  await expect(page.locator(`a[href="/applications/${other.id}"]`)).toHaveCount(
    0,
  );
  await card.click();
  await expect(page).toHaveURL(`/applications/${target.id}`);

  await page.getByRole('button', { name: '상태 변경' }).click();
  const dialog = page.getByRole('dialog', { name: '상태 변경' });
  await dialog.getByRole('combobox', { name: '변경할 상태' }).click();
  await page.getByRole('option', { name: '지원 완료' }).click();
  await dialog.getByRole('textbox', { name: '이력 메모 (선택)' }).fill('제출');
  await dialog.getByRole('button', { name: '변경', exact: true }).click();
  await expect(dialog).toBeHidden();

  // 새로고침해 서버에 저장된 값인지 확인한다.
  await page.reload();
  const history = page.getByRole('region', { name: '상태 이력' });
  await expect(history.getByRole('listitem')).toHaveCount(2);
  await expect(history.getByRole('listitem').first()).toContainText(
    '지원 완료',
  );
  await expect(history.getByRole('listitem').first()).toContainText('제출');

  await page.goto('/applications');
  await expect(
    page
      .getByRole('region', { name: '지원 완료' })
      .locator(`a[href="/applications/${target.id}"]`),
  ).toBeVisible();
});
