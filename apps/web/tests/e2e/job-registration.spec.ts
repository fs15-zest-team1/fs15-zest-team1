import { test, expect } from './fixtures';

test('검수한 공고가 지원함에 저장되고 마감 변경과 제거가 전형 일정에 반영된다', async ({
  page,
}) => {
  await page.goto('/applications/new');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  const field = (name: string) => page.getByRole('textbox', { name });
  await button('수동 등록').click();
  await field('공고 본문').fill('지도 검색 서비스 개발과 운영');
  await field('기업명').fill('오솔지도');
  await field('포지션').fill('프론트엔드 개발자');
  await page.getByRole('combobox').click();
  await page.getByRole('option', { name: '개발', exact: true }).click();
  await field('요구 기술').fill('React\nTypeScript');
  const deadline = page.getByLabel('마감 일시 (선택)');
  await deadline.fill('2030-02-20T18:00');
  await button('검수 완료 및 저장').click();
  await page.getByRole('link', { name: '공고 상세 보기', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '프론트엔드 개발자' }),
  ).toBeVisible();
  await expect(page.getByText('TypeScript', { exact: true })).toBeVisible();
  const jobUrl = page.url();
  const schedules = () =>
    page.getByRole('link', { name: '전형 일정 보기' }).click();
  const upcoming = page.getByRole('region', { name: '다가오는 일정' });
  await schedules();
  await expect(upcoming).toContainText('서류 마감');
  await expect(upcoming).toContainText('18:00');
  await page.goto(jobUrl);
  await button('공고 수정').click();
  await field('기업명').fill('오솔지도랩');
  await deadline.fill('2030-03-11T17:30');
  await button('수정 내용 저장').click();
  await expect(page.getByText('공고를 저장했어요.')).toBeVisible();
  await schedules();
  await expect(upcoming).toContainText('17:30');
  await page.goto(jobUrl);
  await button('공고 수정').click();
  await deadline.fill('');
  await button('수정 내용 저장').click();
  await expect(page.getByText('마감일 미정', { exact: true })).toBeVisible();
  await schedules();
  await expect(upcoming).toContainText('다가오는 일정이 없어요.');
  await page.goto('/applications');
  await expect(page.getByRole('main')).toContainText('오솔지도랩');

  await page.goto(jobUrl);
  await button('공고 삭제').click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('오솔지도랩');
  await button('취소').click();
  await expect(dialog).toBeHidden();
  await expect(button('공고 수정')).toBeEnabled();
  await button('공고 삭제').click();
  await button('함께 삭제').click();
  await expect(page).toHaveURL(/\/applications$/);
  await expect(page.getByRole('main')).not.toContainText('오솔지도랩');
  await page.goto(jobUrl);
  await expect(page.getByText('공고를 찾을 수 없어요.')).toBeVisible();
  await expect(button('공고 삭제')).toHaveCount(0);
});

test('미동의 회원은 외부 AI 호출 없이 입력한 본문으로 검수를 계속할 수 있다', async ({
  page,
}) => {
  await page.goto('/applications/new');
  await page.getByRole('button', { name: '본문 붙여넣기' }).click();
  const text = page.getByRole('textbox', { name: '공고 본문' });
  await text.fill('QA 엔지니어를 채용합니다.');
  await page.getByRole('checkbox', { name: /외부 AI/ }).check();
  await page.getByRole('button', { name: 'AI 분석하기' }).click();
  await expect(
    page.getByRole('dialog', { name: '외부 AI 이용 동의' }),
  ).toBeVisible();
  await page.getByRole('button', { name: '동의 없이 직접 작성' }).click();
  await expect(text).toHaveValue('QA 엔지니어를 채용합니다.');
  await expect(page.getByRole('textbox', { name: '기업명' })).toBeEditable();
});
