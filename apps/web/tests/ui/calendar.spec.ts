import { accessTokenFor, corsHeaders, expect, test } from './test';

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
  const openApplication = upcoming.getByRole('link', {
    name: '선택 일정의 지원 건 열기',
  });
  await expect(openApplication).toHaveCount(1);
  await upcoming.getByRole('button', { name: /기술 면접/ }).click();
  await expect(
    upcoming.getByRole('listitem').nth(1).getByRole('link'),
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

  // 예정 일정이 없는 날짜를 고르면 오른쪽 선택을 해제한다.
  await page.getByRole('button', { name: /^12월 8일/ }).click();
  await expect(upcoming.getByRole('button', { pressed: true })).toHaveCount(0);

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

test('선택한 일정을 파일로 내려받고, 실패하면 다시 시도한다', async ({
  page,
}) => {
  let status = 500;
  await page.route('**/api/schedules/export.ics*', (route) =>
    route.fulfill({
      status,
      contentType: 'text/calendar',
      body: 'BEGIN:VCALENDAR',
      headers: { 'access-control-allow-origin': '*' },
    }),
  );
  await page.goto(preview);
  await page.getByRole('button', { name: '직무 면접 일정 내보내기' }).click();

  const dialog = page.getByRole('dialog', { name: '일정 내보내기' });
  await expect(dialog).toContainText(
    '모노랩 · 2026.12.16 (수) 14:00 · 화상 면접',
  );
  await dialog.getByRole('button', { name: '.ics 다운로드' }).click();
  await expect(dialog.getByRole('alert')).toContainText(
    '일정 파일을 만들지 못했어요',
  );

  status = 200;
  const download = page.waitForEvent('download');
  await dialog.getByRole('button', { name: '다시 시도' }).click();
  expect((await download).suggestedFilename()).toBe('zest-schedules.ics');
  await expect(dialog).toBeHidden();
});

test('내려받는 중에 취소하면 파일을 저장하지 않는다', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/schedules/export.ics*', async (route) => {
    await held;
    await route
      .fulfill({
        contentType: 'text/calendar',
        body: 'BEGIN:VCALENDAR',
        headers: { 'access-control-allow-origin': '*' },
      })
      .catch(() => {});
  });
  let downloads = 0;
  page.on('download', () => (downloads += 1));
  await page.goto(preview);
  const trigger = page.getByRole('button', { name: '직무 면접 일정 내보내기' });
  await trigger.click();

  const dialog = page.getByRole('dialog', { name: '일정 내보내기' });
  await dialog.getByRole('button', { name: '.ics 다운로드' }).click();
  const aborted = page.waitForEvent('requestfailed');
  await dialog.getByRole('button', { name: '취소' }).click();
  await expect(dialog).toBeHidden();
  await aborted;
  release();

  // 다시 열면 처음 상태에서 시작한다.
  await trigger.click();
  await expect(
    dialog.getByRole('button', { name: '.ics 다운로드' }),
  ).toBeEnabled();
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  expect(downloads).toBe(0);
});

test('로그인 토큰을 붙여 받고, 만료됐으면 갱신해서 다시 받는다', async ({
  page,
}) => {
  let refreshes = 0;
  await page.route('**/auth/refresh', (route) => {
    refreshes += 1;
    return route.fulfill({
      headers: corsHeaders,
      json: { accessToken: accessTokenFor('u1', refreshes), expiresIn: 900 },
    });
  });
  const sent: (string | undefined)[] = [];
  await page.route('**/api/schedules/export.ics*', async (route) => {
    // Authorization 헤더가 붙으면 브라우저가 사전 요청을 먼저 보낸다.
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({
        status: 204,
        headers: {
          ...corsHeaders,
          'access-control-allow-headers': 'authorization',
        },
      });
    }
    sent.push(route.request().headers().authorization);
    return route.fulfill({
      status: sent.length === 1 ? 401 : 200,
      contentType: 'text/calendar',
      body: 'BEGIN:VCALENDAR',
      headers: corsHeaders,
    });
  });
  await page.goto(preview);
  await page.getByRole('button', { name: '직무 면접 일정 내보내기' }).click();

  const download = page.waitForEvent('download');
  await page
    .getByRole('dialog', { name: '일정 내보내기' })
    .getByRole('button', { name: '.ics 다운로드' })
    .click();
  await download;
  expect(sent).toEqual([
    `Bearer ${accessTokenFor('u1', 1)}`,
    `Bearer ${accessTokenFor('u1', 2)}`,
  ]);
});
