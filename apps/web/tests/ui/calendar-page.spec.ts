import { expect, test, type Page } from './test';

const summary = (expiringCertifications: object[]) => ({
  data: {
    dashboardSummary: {
      __typename: 'DashboardSummary',
      expiringCertifications,
    },
  },
});

/** body는 전형 일정 조회, certifications는 만료 예정 스펙 조회의 응답이다. */
async function respond(
  page: Page,
  body: object,
  certifications: () => object = () => summary([]),
) {
  await page.route('**/graphql', (route) =>
    route.fulfill({
      json: /query CalendarExpiringCertifications\b/.test(
        route.request().postData() ?? '',
      )
        ? certifications()
        : body,
      headers: {
        'access-control-allow-origin': 'http://127.0.0.1:3105',
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type',
      },
    }),
  );
}

const schedule = (
  id: string,
  title: string,
  scheduledAt: string | null,
  applicationId = '1',
) => ({
  __typename: 'ApplicationSchedule',
  id,
  applicationId,
  companyName: '모노랩',
  title,
  scheduledAt,
  isCompleted: false,
});

test('API 일정을 현재 날짜 기준의 회원 셸 화면에 표시', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T09:00:00+09:00'));
  await respond(page, {
    data: {
      schedules: [
        schedule('3', '종료 면접', '2027-01-08T10:00:00+09:00', '2'),
        schedule('1', '직무 면접', '2027-01-09T14:00:00+09:00'),
        schedule('2', '결과 발표', null),
      ],
      applications: [
        { __typename: 'Application', id: '1', isClosed: false },
        { __typename: 'Application', id: '2', isClosed: true },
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
  // 만료 예정 스펙이 없으면 구역을 만들지 않는다.
  await expect(
    page.getByRole('region', { name: '만료 예정 스펙' }),
  ).toHaveCount(0);
});

const noSchedules = { data: { schedules: [], applications: [] } };

const certification = (id: string, name: string, expiresAt: string) => ({
  __typename: 'Certification',
  id,
  name,
  expiresAt,
});

test('만료 예정 스펙을 D-day와 날짜 칸에 표시', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T09:00:00+09:00'));
  const sameDay = {
    data: {
      schedules: [schedule('1', '직무 면접', '2027-01-15T14:00:00+09:00')],
      applications: [{ __typename: 'Application', id: '1', isClosed: false }],
    },
  };
  await respond(page, sameDay, () =>
    summary([
      // 자정 전에 받은 어제 만료분은 표시하지 않는다.
      certification('1', 'OPIc', '2027-01-04'),
      certification('2', 'TOEIC', '2027-01-05'),
      certification('3', 'SQLD', '2027-01-15'),
    ]),
  );
  await page.goto('/calendar');

  const expiring = page.getByRole('region', { name: '만료 예정 스펙' });
  await expect(expiring.getByRole('listitem')).toHaveCount(2);
  await expect(expiring.getByRole('listitem').first()).toContainText('D-DAY');
  await expect(expiring.getByRole('listitem').nth(1)).toContainText(
    '01.15 (금) 만료',
  );
  await expect(expiring.getByRole('listitem').nth(1)).toContainText('D-10');
  await expect(
    expiring.getByRole('link', { name: '내 스펙 보기' }).first(),
  ).toHaveAttribute('href', '/experiences?tab=specs');
  await expect(
    page.getByRole('region', { name: '다가오는 일정' }),
  ).toContainText('직무 면접');

  await page
    .getByRole('button', {
      name: '1월 15일, 일정 1개, 스펙 만료 1개: 직무 면접, SQLD 만료',
    })
    .click();
  await expect(
    page.getByRole('region', {
      name: '1월 15일 금요일 · 일정 1개, 스펙 만료 1개',
    }),
  ).toContainText('SQLD');
});

test('이름이 긴 스펙도 날짜 칸에서 만료 글자가 잘리지 않는다', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2027-01-05T09:00:00+09:00'));
  await respond(page, noSchedules, () =>
    summary([certification('1', '컴퓨터활용능력 1급 실기', '2027-01-15')]),
  );

  for (const width of [1440, 1024, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/calendar');
    const cell = page.getByRole('button', {
      name: '1월 15일, 스펙 만료 1개: 컴퓨터활용능력 1급 실기 만료',
    });
    const suffix = cell.getByText('만료', { exact: true });
    await expect(suffix).toBeVisible();
    // 글자가 자기 상자 안에 다 들어가고, 상자가 날짜 칸 밖으로 나가지 않는다.
    expect(
      await suffix.evaluate((element) => {
        const own = element.getBoundingClientRect();
        const box = element.closest('button')!.getBoundingClientRect();
        return (
          element.scrollWidth <= element.clientWidth + 1 &&
          own.left >= box.left &&
          own.right <= box.right
        );
      }),
    ).toBe(true);
  }
});

test('스펙 조회만 실패하면 일정은 남기고 다시 불러온다', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T09:00:00+09:00'));
  let fail = true;
  const oneSchedule = {
    data: {
      schedules: [schedule('1', '직무 면접', '2027-01-09T14:00:00+09:00')],
      applications: [{ __typename: 'Application', id: '1', isClosed: false }],
    },
  };
  await respond(page, oneSchedule, () =>
    fail
      ? {
          errors: [
            {
              message: '서버 오류',
              extensions: { code: 'INTERNAL_SERVER_ERROR' },
            },
          ],
        }
      : summary([certification('1', 'SQLD', '2027-01-15')]),
  );
  await page.goto('/calendar');

  const expiring = page.getByRole('region', { name: '만료 예정 스펙' });
  const upcoming = page.getByRole('region', { name: '다가오는 일정' });
  await expect(expiring).toContainText('만료 예정 스펙을 불러오지 못했어요.');
  await expect(page.getByRole('heading', { name: '2027년 1월' })).toBeVisible();
  await expect(upcoming.getByRole('listitem')).toContainText('직무 면접');

  fail = false;
  await expiring.getByRole('button', { name: '스펙 다시 불러오기' }).click();
  await expect(expiring.getByRole('listitem')).toContainText('SQLD');
  await expect(upcoming.getByRole('listitem')).toContainText('직무 면접');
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
