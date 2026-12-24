import { expect, test, type Page } from '@playwright/test';

async function respond(page: Page, body: object) {
  await page.route('**/graphql', (route) =>
    route.fulfill({
      json: body,
      headers: {
        'access-control-allow-origin': 'http://127.0.0.1:3105',
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type',
      },
    }),
  );
}

const schedule = (id: string, title: string, scheduledAt: string | null) => ({
  __typename: 'ApplicationSchedule',
  id,
  applicationId: '1',
  companyName: '모노랩',
  title,
  scheduledAt,
  isCompleted: false,
});

test('API 일정을 현재 날짜 기준의 회원 셸 화면에 표시', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T09:00:00+09:00'));
  await respond(page, {
    data: {
      applications: [
        {
          __typename: 'Application',
          isClosed: false,
          schedules: [
            schedule('1', '직무 면접', '2027-01-09T14:00:00+09:00'),
            schedule('2', '결과 발표', null),
          ],
        },
        {
          __typename: 'Application',
          isClosed: true,
          schedules: [schedule('3', '종료 면접', '2027-01-08T10:00:00+09:00')],
        },
      ],
    },
  });
  await page.goto('/calendar');

  await expect(
    page.getByRole('heading', { level: 1, name: '내 일정' }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('navigation', { name: '회원 내비게이션' })
      .getByRole('link', { name: '내 일정' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: '2027년 1월' })).toBeVisible();
  await expect(page.getByText('기준일 01.05')).toBeVisible();

  const upcoming = page.getByRole('region', { name: '다가오는 일정' });
  await expect(upcoming.getByRole('listitem')).toHaveCount(1);
  await expect(upcoming).toContainText('직무 면접');
  // D-day는 화면의 오늘(01.05) 기준이다.
  await expect(upcoming).toContainText('D-4');
  await expect(page.getByRole('region', { name: '일시 미정' })).toContainText(
    '결과 발표',
  );
});

test('조회 오류면 다시 시도', async ({ page }) => {
  await respond(page, {
    errors: [
      {
        message: '서버 오류',
        extensions: { code: 'INTERNAL_SERVER_ERROR' },
      },
    ],
  });
  await page.goto('/calendar');
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    '일정을 불러오지 못했어요',
  );
  await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible();
});
