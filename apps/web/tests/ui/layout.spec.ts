import { corsHeaders, expect, test, type Page } from './test';

test('공개 및 회원 공고에서 동일한 콘텐츠를 Shell로 조합', async ({ page }) => {
  await page.goto('/ui-preview/layouts?variant=public');
  const header = page.getByRole('banner');
  await expect(header).toHaveCSS('height', '76px');
  await expect(header).toHaveCSS('padding-left', '88px');
  await expect(header.getByRole('link', { name: '채용 공고' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  const main = page.getByRole('main');
  await expect(
    main.getByRole('heading', { name: '채용 공고', exact: true }),
  ).toBeVisible();
  const publicCard = await main.getByRole('article').first().innerText();
  await header.getByRole('button', { name: '로그인' }).click();
  await expect(page.getByRole('dialog', { name: '로그인' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(header.getByRole('button', { name: '로그인' })).toBeFocused();

  await page.goto('/ui-preview/layouts?variant=member&active=jobs');
  const sidebar = page.getByRole('complementary', { name: '회원 작업 공간' });
  await expect(sidebar).toHaveCSS('width', '224px');
  await expect(
    sidebar.getByRole('link', { name: '채용 공고' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(
    main.getByRole('heading', { name: '채용 공고', exact: true }),
  ).toBeVisible();
  await expect(main.getByRole('article').first()).toHaveText(publicCard, {
    useInnerText: true,
  });
});

test('APP 지원함 목록, 독립 스크롤, 상세와 공통 UI 조합', async ({ page }) => {
  await page.goto('/ui-preview/layouts?variant=member');
  const sidebar = page.getByRole('complementary', { name: '회원 작업 공간' });
  await expect(sidebar.getByRole('link', { name: '지원함' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(sidebar.getByRole('link', { name: '지원함' })).toHaveCSS(
    'background-color',
    'rgb(255, 244, 216)',
  );
  const main = page.getByRole('main');
  await expect(main).toHaveCSS('padding-left', '40px');
  await expect(main).toHaveCSS('padding-top', '48px');
  await main.getByRole('article').last().scrollIntoViewIfNeeded();
  expect(await main.evaluate((element) => element.scrollTop)).toBeGreaterThan(
    0,
  );
  expect(
    await main.evaluate(
      (element) => element.scrollWidth === element.clientWidth,
    ),
  ).toBe(true);
  const account = sidebar.getByRole('button', { name: '서지안 내 계정' });
  await expect(account).toBeInViewport();
  expect(
    await sidebar.evaluate((element) => element.getBoundingClientRect().y),
  ).toBe(0);
  await account.press('Enter');
  await expect(page.getByRole('dialog', { name: '내 계정' })).toHaveCSS(
    'width',
    '480px',
  );
  await page.keyboard.press('Escape');
  await expect(account).toBeFocused();

  await main.getByRole('link', { name: '상세 보기' }).click();
  const breadcrumb = page.getByRole('navigation', { name: '현재 위치' });
  await expect(breadcrumb).toHaveCSS('height', '56px');
  await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText(
    '모노랩',
  );
  await expect(
    main.getByRole('heading', { name: '프론트엔드 개발자', exact: true }),
  ).toBeVisible();
  await expect(main.getByText('면접 진행', { exact: true })).toBeVisible();
  await expect(main).toHaveCSS('padding-top', '32px');
  const stateChange = main.getByRole('button', { name: '상태 변경' });
  await stateChange.click();
  const dialog = page.getByRole('dialog', { name: '상태 변경' });
  await dialog
    .getByRole('textbox', { name: '공고 URL' })
    .fill('https://example.com/job');
  await page.keyboard.press('Escape');
  await expect(stateChange).toBeFocused();
  await breadcrumb.getByRole('link', { name: '지원함' }).click();
  await expect(
    main.getByRole('heading', { name: '지원함', exact: true }),
  ).toBeVisible();
});

test('관리자 Sidebar 활성 메뉴와 Breadcrumb 동기화', async ({ page }) => {
  await page.goto('/ui-preview/layouts?variant=admin');
  const sidebar = page.getByRole('complementary', { name: '관리자 작업 공간' });
  const active = sidebar.getByRole('link', { name: '표준 역량 태그' });
  await expect(active).toHaveAttribute('aria-current', 'page');
  await expect(active).toHaveCSS('color', 'rgb(146, 64, 14)');
  await expect(sidebar).toHaveCSS('width', '224px');
  const ai = sidebar.getByRole('link', { name: 'AI 운영' });
  await ai.press('Enter');
  await expect(ai).toHaveAttribute('aria-current', 'page');
  await expect(active).not.toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: 'AI 운영' })).toBeVisible();
  await expect(
    page
      .getByRole('navigation', { name: '현재 위치' })
      .locator('[aria-current="page"]'),
  ).toHaveText('AI 운영');
  await expect(
    page.getByRole('status').filter({ hasText: '조회 완료' }),
  ).toBeVisible();
});

test('회원 셸의 서비스 메뉴 경로와 현재 위치', async ({ page }) => {
  await page.goto('/ui-preview/layouts?variant=member-shell');
  const sidebar = page.getByRole('complementary', { name: '회원 작업 공간' });
  const links = sidebar.getByRole('navigation').getByRole('link');
  await expect(links).toHaveText([
    '채용 공고',
    '내 경험',
    '지원함',
    '내 일정',
    '모의 면접',
  ]);
  expect(
    await links.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('href')),
    ),
  ).toEqual([
    '/jobs',
    '/experiences',
    '/applications',
    '/calendar',
    '/interviews',
  ]);
  await expect(sidebar.getByRole('link', { name: '내 일정' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(sidebar.getByRole('link', { name: 'Zest' })).toHaveAttribute(
    'href',
    '/applications',
  );
  await expect(
    sidebar.getByRole('button', { name: '서지안 내 계정' }),
  ).toBeVisible();
});

async function openMenu(page: Page) {
  await page.getByRole('button', { name: '메뉴 열기' }).click();
  return page.getByRole('dialog', { name: '메뉴' });
}

test('좁은 화면에서는 사이드바 대신 메뉴 서랍으로 이동', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/experiences');
  await expect(
    page.getByRole('complementary', { name: '회원 작업 공간' }),
  ).toBeHidden();

  // 같은 화면에 머무는 링크여도 서랍은 닫힌다.
  let drawer = await openMenu(page);
  const current = drawer.getByRole('link', { name: '내 경험' });
  await expect(current).toHaveAttribute('aria-current', 'page');
  await current.click();
  await expect(drawer).toBeHidden();

  drawer = await openMenu(page);
  await drawer.getByRole('link', { name: '지원함' }).click();
  await expect(page).toHaveURL(/\/applications$/);
});

test('메뉴를 연 채 화면을 넓히면 서랍을 닫는다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/experiences');
  const drawer = await openMenu(page);
  await expect(drawer).toBeVisible();

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(drawer).toBeHidden();
  await expect(
    page.getByRole('complementary', { name: '회원 작업 공간' }),
  ).toBeVisible();
});

test('저장하지 않은 편집 중 메뉴를 고르면 서랍을 닫고 확인창만 보인다', async ({
  page,
}) => {
  // 편집 화면은 실제 API로 경험을 읽으므로 그 조회만 mock한다.
  await page.route('**/graphql', (route) =>
    /query Experience\b/.test(route.request().postData() ?? '')
      ? route.fulfill({
          headers: corsHeaders,
          json: {
            data: {
              experience: {
                __typename: 'Experience',
                id: 'exp-1',
                title: '공통 폼 접근성 개선',
                roleTitle: null,
                periodStart: null,
                periodEnd: null,
                isOngoing: false,
                toolsAndSkills: [],
                situation: '상황',
                task: '과제',
                action: '행동',
                result: '결과',
                sourceType: 'MANUAL',
                sourceUrl: null,
                citedCoverLetterCount: 0,
                tags: [],
              },
            },
          },
        })
      : route.fallback(),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/experiences/exp-1/edit');
  const title = page.getByRole('textbox', { name: /제목/ });
  await title.fill('고친 제목');

  const drawer = await openMenu(page);
  await drawer.getByRole('link', { name: '지원함' }).click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toBeVisible();
  // 확인창이 뒤를 가려 역할로는 서랍이 늘 안 보이므로 DOM에서 확인한다.
  await expect(page.locator('[data-mobile-menu]')).toHaveCount(0);

  await confirm.getByRole('button', { name: '취소' }).click();
  await expect(title).toHaveValue('고친 제목');

  await openMenu(page);
  await drawer.getByRole('link', { name: '지원함' }).click();
  await confirm.getByRole('button', { name: '나가기' }).click();
  await expect(page).toHaveURL(/\/applications$/);
});
