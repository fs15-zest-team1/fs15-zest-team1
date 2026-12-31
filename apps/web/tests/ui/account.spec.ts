import {
  accessTokenFor,
  corsHeaders,
  expect,
  me,
  test,
  type Page,
} from './test';

const emptyLists = { experiences: [], tags: [] };

/** 저장하면 바뀐 내용으로 다시 응답하고, 보낸 입력을 기록한다. */
async function mockAccount(
  page: Page,
  initial: object = me,
  updateErrors?: object[],
) {
  let current = initial;
  const inputs: object[] = [];
  await page.route('**/graphql', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    const { query, variables } = route.request().postDataJSON();
    if (!query.includes('updateProfile'))
      return route.fulfill({
        headers: corsHeaders,
        json: { data: { me: current, ...emptyLists } },
      });
    inputs.push(variables.input);
    if (!updateErrors) current = { ...current, ...variables.input };
    await route.fulfill({
      headers: corsHeaders,
      json: updateErrors
        ? { errors: updateErrors }
        : { data: { updateProfile: { id: 'u1' } } },
    });
  });
  return inputs;
}

const accountButton = (page: Page, name = '서지안 내 계정') =>
  page
    .getByRole('complementary', { name: '회원 작업 공간' })
    .getByRole('button', { name });

async function openSettings(page: Page) {
  await accountButton(page).click();
  await page.getByRole('button', { name: '계정 설정' }).click();
  return page.getByRole('dialog', { name: '계정 설정' });
}

test('계정 버튼 위에 메뉴를 열고 바깥 클릭·Escape로 닫는다', async ({
  page,
}) => {
  await mockAccount(page);
  await page.goto('/experiences');
  const account = accountButton(page);
  const settings = page.getByRole('button', { name: '계정 설정' });

  await account.click();
  await expect(account).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('jian.seo@example.com')).toBeVisible();
  await expect(settings).toBeInViewport({ ratio: 1 });

  await page.getByRole('heading', { level: 1 }).click();
  await expect(settings).toBeHidden();

  await account.click();
  await page.keyboard.press('Escape');
  await expect(settings).toBeHidden();
});

test('프로필을 저장하면 창을 닫고 사이드바 이름을 바꾼다', async ({ page }) => {
  const inputs = await mockAccount(page);
  await page.goto('/experiences');
  const dialog = await openSettings(page);

  await dialog.getByRole('textbox', { name: '닉네임' }).fill('새 이름');
  await dialog.getByRole('textbox', { name: 'GitHub 사용자 ID' }).fill('octo');
  await dialog.getByRole('combobox', { name: '희망 직군' }).click();
  await page.getByRole('option', { name: '데이터' }).click();
  await dialog.getByRole('button', { name: '저장' }).click();

  await expect(dialog).toBeHidden();
  await expect(accountButton(page, '새 이름 내 계정')).toBeFocused();
  expect(inputs).toEqual([
    { nickname: '새 이름', preferredCategory: 'DATA', githubUsername: 'octo' },
  ]);
});

test('GitHub 로그인 회원의 GitHub ID는 읽기 전용이고 보내지 않는다', async ({
  page,
}) => {
  const inputs = await mockAccount(page, {
    ...me,
    oauthAccount: { provider: 'GITHUB', providerUsername: 'octocat' },
  });
  await page.goto('/experiences');
  const dialog = await openSettings(page);
  const github = dialog.getByRole('textbox', { name: 'GitHub 사용자 ID' });
  await expect(github).toHaveValue('octocat');
  await expect(github).not.toBeEditable();

  await dialog.getByRole('button', { name: '저장' }).click();
  await expect(dialog).toBeHidden();
  expect(inputs).toEqual([{ nickname: '서지안', preferredCategory: 'DEV' }]);
});

test('저장이 거절되면 입력을 유지하고 사유를 보여 준다', async ({ page }) => {
  await mockAccount(page, me, [
    {
      message: '입력값을 확인해 주세요.',
      extensions: {
        code: 'VALIDATION_ERROR',
        fieldErrors: { githubUsername: 'GitHub 사용자 ID를 확인해 주세요.' },
      },
    },
  ]);
  await page.goto('/experiences');
  const dialog = await openSettings(page);
  const github = dialog.getByRole('textbox', { name: 'GitHub 사용자 ID' });
  await github.fill('잘못된 값');
  await dialog.getByRole('button', { name: '저장' }).click();
  await expect(dialog.getByRole('alert')).toHaveText(
    'GitHub 사용자 ID를 확인해 주세요.',
  );
  await expect(github).toHaveValue('잘못된 값');
});

test('다른 탭에서 계정이 바뀌었으면 저장하지 않고 새 계정으로 다시 연다', async ({
  page,
}) => {
  const [first, second] = [accessTokenFor('u1'), accessTokenFor('u2')];
  let current = first;
  let expired = false;
  const updatedWith: (string | null)[] = [];
  await page.route('**/auth/refresh', (route) =>
    route.fulfill({ headers: corsHeaders, json: { accessToken: current } }),
  );
  await page.route('**/graphql', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    const authorization = await route.request().headerValue('authorization');
    if (route.request().postData()?.includes('updateProfile'))
      updatedWith.push(authorization);
    const isFirst = authorization === `Bearer ${first}`;
    await route.fulfill({
      headers: corsHeaders,
      json:
        isFirst && expired
          ? { errors: [{ extensions: { code: 'UNAUTHENTICATED' } }] }
          : {
              data: {
                me: isFirst ? me : { ...me, id: 'u2', nickname: '다른 회원' },
                updateProfile: { id: 'u' },
                ...emptyLists,
              },
            },
    });
  });
  await page.goto('/experiences');
  const dialog = await openSettings(page);
  await dialog.getByRole('textbox', { name: '닉네임' }).fill('첫 계정 이름');

  expired = true;
  current = second;
  await dialog.getByRole('button', { name: '저장' }).click();

  await expect(accountButton(page, '다른 회원 내 계정')).toBeVisible();
  expect(updatedWith).toEqual([`Bearer ${first}`]);
});

test('로그아웃하면 로그인 화면으로 가고, 실패하면 알린다', async ({ page }) => {
  await mockAccount(page);
  let status = 500;
  await page.route('**/auth/logout', (route) =>
    route.fulfill({ status, headers: corsHeaders }),
  );
  await page.goto('/experiences');
  // 화면 안에서 이동해야 뒤로 갔을 때 메모리에 남은 상태를 확인할 수 있다.
  await page.getByRole('button', { name: '경험 등록' }).first().click();
  await expect(page).toHaveURL(/\/experiences\/new/);
  await accountButton(page).click();
  const logout = page.getByRole('button', { name: '로그아웃' });
  await logout.click();
  await expect(page.getByText('로그아웃하지 못했어요')).toBeVisible();

  status = 204;
  await page.route('**/auth/refresh', (route) =>
    route.fulfill({ status: 401, headers: corsHeaders, json: {} }),
  );
  await logout.click();
  await expect(page).toHaveURL('/login');

  // 새로고침 없이 이동했으므로 뒤로 가도 이전 회원의 화면이 남지 않아야 한다.
  await page.goBack();
  await expect(page).toHaveURL('/login');
  await expect(accountButton(page)).toHaveCount(0);
});

test('로그아웃과 겹친 저장은 그사이 로그인한 다른 계정으로 보내지 않는다', async ({
  page,
}) => {
  const [first, second] = [accessTokenFor('u1'), accessTokenFor('u2')];
  let expired = false;
  const updatedWith: (string | null)[] = [];
  await page.route('**/graphql', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    const isUpdate = route.request().postData()?.includes('updateProfile');
    if (isUpdate)
      updatedWith.push(await route.request().headerValue('authorization'));
    await route.fulfill({
      headers: corsHeaders,
      json:
        isUpdate && expired
          ? { errors: [{ extensions: { code: 'UNAUTHENTICATED' } }] }
          : { data: { me, updateProfile: { id: 'u' }, ...emptyLists } },
    });
    expired &&= !isUpdate;
  });
  let current = first;
  let refreshes = 0;
  await page.route('**/auth/refresh', async (route) => {
    await route.fulfill({
      headers: corsHeaders,
      json: { accessToken: current },
    });
    refreshes += 1;
  });
  let finishLogout!: () => void;
  const held = new Promise<void>((resolve) => (finishLogout = resolve));
  await page.route('**/auth/logout', async (route) => {
    await held;
    await route.fulfill({ status: 204, headers: corsHeaders });
  });

  await page.goto('/experiences');
  await accountButton(page).click();
  await page.getByRole('button', { name: '로그아웃' }).click();
  await page.getByRole('button', { name: '계정 설정' }).click();
  expired = true;
  await page
    .getByRole('dialog', { name: '계정 설정' })
    .getByRole('button', { name: '저장' })
    .click();
  // 저장이 거절되어 시작한 갱신이 로그아웃이 끝나기를 기다린다.
  await expect
    .poll(() =>
      page.evaluate(
        async () => (await navigator.locks.query()).pending?.length,
      ),
    )
    .toBe(1);

  current = second;
  finishLogout();
  await expect.poll(() => refreshes).toBe(2);
  await expect(page).toHaveURL('/login');
  await expect(
    page.getByRole('link', { name: 'Google로 로그인' }),
  ).toBeVisible();
  expect(updatedWith).toEqual([`Bearer ${first}`]);
});

test('저장하지 않은 내용이 있으면 로그아웃 전에 확인한다', async ({ page }) => {
  await mockAccount(page);
  let logouts = 0;
  await page.route('**/auth/logout', (route) => {
    logouts += 1;
    return route.fulfill({
      status: logouts === 1 ? 500 : 204,
      headers: corsHeaders,
    });
  });
  // 확인을 마쳤으면 브라우저의 이탈 확인창이 한 번 더 뜨지 않아야 한다.
  const nativeDialogs: string[] = [];
  page.on('dialog', (dialog) => {
    nativeDialogs.push(dialog.type());
    return dialog.dismiss();
  });
  await page.goto('/experiences/new');
  const title = page.getByRole('textbox', { name: /제목|경험명/ }).first();
  await title.fill('작성 중인 경험');
  const requestLogout = async () => {
    await accountButton(page).click();
    await page.getByRole('button', { name: '로그아웃' }).click();
    return page.getByRole('alertdialog', {
      name: '저장하지 않은 변경이 있어요',
    });
  };

  let confirm = await requestLogout();
  await confirm.getByRole('button', { name: '취소' }).click();
  await expect(confirm).toBeHidden();
  expect(logouts).toBe(0);
  await expect(title).toHaveValue('작성 중인 경험');

  confirm = await requestLogout();
  await confirm.getByRole('button', { name: '로그아웃' }).click();
  await expect(page.getByText('로그아웃하지 못했어요')).toBeVisible();
  await expect(title).toHaveValue('작성 중인 경험');

  await page.getByRole('button', { name: '로그아웃' }).click();
  await confirm.getByRole('button', { name: '로그아웃' }).click();
  await expect(page).toHaveURL('/login');
  expect(logouts).toBe(2);
  expect(nativeDialogs).toEqual([]);
});

test('좁은 화면에서는 메뉴 서랍 안에서 계정 설정을 연다', async ({ page }) => {
  await mockAccount(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/experiences');
  await page.getByRole('button', { name: '메뉴 열기' }).click();
  const drawer = page.getByRole('dialog', { name: '메뉴' });
  // 개발 서버의 도구 버튼이 이 자리를 덮어 키보드로 연다.
  await drawer.getByRole('button', { name: '서지안 내 계정' }).press('Enter');
  await drawer.getByRole('button', { name: '계정 설정' }).click();
  const dialog = page.getByRole('dialog', { name: '계정 설정' });
  await expect(dialog).toBeInViewport({ ratio: 1 });
  await dialog.getByRole('button', { name: '닫기' }).click();
  await expect(dialog).toBeHidden();
  await expect(
    drawer.getByRole('button', { name: '서지안 내 계정' }),
  ).toBeFocused();
});

test('계정 설정을 입력하는 중에 화면이 넓어져도 입력을 유지한다', async ({
  page,
}) => {
  const inputs = await mockAccount(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/experiences');
  await page.getByRole('button', { name: '메뉴 열기' }).click();
  const drawer = page.getByRole('dialog', { name: '메뉴' });
  await drawer.getByRole('button', { name: '서지안 내 계정' }).press('Enter');
  await drawer.getByRole('button', { name: '계정 설정' }).click();
  const dialog = page.getByRole('dialog', { name: '계정 설정' });
  const nickname = dialog.getByRole('textbox', { name: '닉네임' });
  await nickname.fill('새 이름');

  await page.setViewportSize({ width: 844, height: 390 });
  await expect(drawer).toBeHidden();
  await expect(nickname).toHaveValue('새 이름');

  await dialog.getByRole('button', { name: '저장' }).click();
  await expect(dialog).toBeHidden();
  await expect(accountButton(page, '새 이름 내 계정')).toBeFocused();
  expect(inputs).toHaveLength(1);
});
