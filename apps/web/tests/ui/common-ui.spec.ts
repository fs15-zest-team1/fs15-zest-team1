import { expect, test, type Locator, type Page } from '@playwright/test';

async function expectKeyboardScrollToEnd(page: Page, area: Locator) {
  await expect(area).toBeFocused();
  await expect(area).toHaveJSProperty('scrollTop', 0);
  await page.keyboard.press('End');
  await expect
    .poll(() =>
      area.evaluate(
        (element) =>
          element.scrollHeight - element.clientHeight - element.scrollTop,
      ),
    )
    .toBeLessThanOrEqual(1);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/ui-preview');
  await expect(
    page.getByRole('heading', { name: '기본 공통 UI 검증' }),
  ).toBeVisible();
});

test('Button 크기, 키보드 실행, Loading 및 Disabled', async ({ page }) => {
  const primary = page
    .getByRole('button', { name: '공고 등록', exact: true })
    .first();
  await expect(primary).toHaveCSS('height', '48px');
  await expect(primary.locator(':scope > span')).toHaveCSS('height', '40px');
  await expect(primary.locator(':scope > span')).toHaveCSS(
    'background-color',
    'rgb(4, 120, 87)',
  );
  await expect(
    page.getByRole('button', { name: '닫기', exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole('button', { name: '검색', exact: true }),
  ).toBeEnabled();

  const form = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: '폼 제출' }) });
  const save = form.getByRole('button', { name: '저장 요청' });
  await save.focus();
  await page.keyboard.press('Enter');
  const loading = form.getByRole('button', { name: '저장 중…' });
  await expect(loading).toBeDisabled();
  await expect(loading).toHaveAttribute('aria-busy', 'true');
  await expect(form.getByRole('status')).toHaveText(
    '요청 1회 · 제출 0회 · 선택 아니요',
  );
  await form.getByRole('button', { name: '요청 완료' }).click();
  await expect(save).toBeEnabled();
});

test('FormField의 Label, 설명, 오류 연결 및 네이티브 폼 제출', async ({
  page,
}) => {
  const form = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: '폼 제출' }) });
  const field = form.getByRole('textbox', { name: '경험 제목' });
  const checkbox = form.getByRole('checkbox', {
    name: '경험 선택',
    exact: true,
  });
  await expect(field).toHaveAccessibleDescription(
    '경험을 구분할 수 있는 제목을 입력하세요. 경험 제목을 입력하세요.',
  );
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveJSProperty('required', true);
  await form.locator('label').filter({ hasText: '경험 제목' }).click();
  await expect(field).toBeFocused();
  await expect(field).toHaveCSS('outline-style', 'solid');
  await form.getByRole('button', { name: '폼 제출' }).click();
  await expect(form.getByRole('status')).toHaveText(
    '요청 0회 · 제출 0회 · 선택 아니요',
  );
  await field.fill('공통 FE 회귀 검증');
  await expect(field).not.toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription(
    '경험을 구분할 수 있는 제목을 입력하세요.',
  );
  await checkbox.focus();
  await page.keyboard.press('Space');
  await expect(checkbox).toBeChecked();
  await form.getByRole('button', { name: '폼 제출' }).click();
  await expect(form.getByRole('status')).toHaveText(
    '요청 0회 · 제출 1회 · 선택 예',
  );
  await expect(
    page.getByRole('textbox', { name: '작성된 답변' }),
  ).toBeDisabled();
  await expect(
    page.getByRole('textbox', { name: '검수할 내용' }),
  ).toHaveAttribute('aria-invalid', 'true');
});

test('Select 필수값, 키보드 선택, 제어형 값 및 네이티브 제출', async ({
  page,
}) => {
  const field = page.getByRole('combobox', { name: '일정 유형', exact: true });
  const controlled = page.getByRole('combobox', {
    name: '제어형 일정 유형',
    exact: true,
  });
  const submit = page.getByRole('button', { name: '선택 제출' });
  await expect(field).toHaveAccessibleDescription('단일 선택');
  await expect(
    page.getByRole('combobox', { name: '선택 불가' }),
  ).toBeDisabled();
  await expect(
    page.getByRole('combobox', { name: '필수 전형' }),
  ).toHaveAttribute('aria-invalid', 'true');
  await submit.click();
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription('단일 선택 선택해 주세요.');
  await page.getByRole('button', { name: '선택 초기화' }).click();
  await expect(field).not.toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription('단일 선택');

  await field.press('Space');
  await expect(page.getByRole('listbox')).toBeVisible();
  await expect(
    page.getByRole('option', { name: '종료된 전형' }),
  ).toHaveAttribute('aria-disabled', 'true');
  // Radix moves option focus asynchronously, so confirm it before each key press.
  const documentOption = page.getByRole('option', { name: '서류 전형' });
  await expect(documentOption).toBeFocused();
  await page.keyboard.press('Home');
  await expect(documentOption).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(field).toHaveText('서류 전형');
  await expect(field).not.toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription('단일 선택');
  await controlled.press('Space');
  await expect(page.getByRole('option', { name: '직무 면접' })).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('option', { name: '최종 면접' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(controlled).toHaveText('최종 면접');
  await submit.click();
  await expect(
    page.getByText('선택 결과: document / final', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: '선택 초기화' }).click();
  await expect(field).toHaveText('일정 유형 선택');
  await expect(controlled).toHaveText('직무 면접');
});

test('Dialog 포커스 순환, Select Portal, Escape 및 포커스 복원', async ({
  page,
}) => {
  const trigger = page.getByRole('button', { name: '일정 편집 열기' });
  await trigger.press('Enter');
  const dialog = page.getByRole('dialog', { name: '전형 일정 편집' });
  const close = dialog.getByRole('button', { name: '닫기', exact: true });
  const save = dialog.getByRole('button', { name: '저장 및 닫기' });
  await expect(dialog).toHaveAccessibleDescription('일정 정보를 확인하세요.');
  await expect(close).toBeFocused();
  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
  await page.keyboard.press('Shift+Tab');
  await expect(save).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await dialog.getByRole('combobox', { name: '모달 일정 유형' }).press('Space');
  await expect(page.getByRole('listbox')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toBeHidden();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('AlertDialog 취소 및 명시적 확인', async ({ page }) => {
  const trigger = page.getByRole('button', { name: '재생성 확인 열기' });
  await trigger.click();
  const dialog = page.getByRole('alertdialog', {
    name: 'AI 초안을 다시 만들까요?',
  });
  await expect(dialog.getByRole('button', { name: '계속 편집' })).toBeFocused();
  await page.mouse.click(10, 10);
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.getByText('확인 0회', { exact: true })).toBeVisible();
  await trigger.click();
  await dialog.getByRole('button', { name: '새 초안 생성' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('확인 1회', { exact: true })).toBeVisible();
});

test('Drawer 너비, 긴 내용 스크롤, 행동 영역 및 닫기', async ({ page }) => {
  const account = page.getByRole('button', { name: '내 계정 Drawer 열기' });
  await account.click();
  const accountDialog = page.getByRole('dialog', { name: '내 계정' });
  await expect(accountDialog).toHaveCSS('width', '480px');
  await expect(
    accountDialog.getByRole('button', { name: '닫기' }),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(accountDialog).toBeHidden();
  await expect(account).toBeFocused();

  const wide = page.getByRole('button', { name: '경험 선택 Drawer 열기' });
  await wide.click();
  const dialog = page.getByRole('dialog', { name: '활용할 경험 선택' });
  await expect(dialog).toHaveCSS('width', '644px');
  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
  const lastExperience = dialog.getByRole('checkbox', {
    name: '경험 18',
    exact: true,
  });
  await lastExperience.scrollIntoViewIfNeeded();
  await lastExperience.check();
  await expect(lastExperience).toBeChecked();
  const apply = dialog.getByRole('button', { name: '선택 적용' });
  await expect(apply).toBeInViewport();
  await apply.click();
  await expect(dialog).toBeHidden();
  await expect(wide).toBeFocused();
});

for (const [name, role] of [
  ['Dialog', 'dialog'],
  ['AlertDialog', 'alertdialog'],
  ['Drawer', 'dialog'],
] as const) {
  test(`${name} 긴 공고명 및 URL 줄바꿈`, async ({ page }) => {
    const jobName = '글로벌서비스플랫폼프론트엔드개발자채용공고'.repeat(2);
    const url = `https://example.com/jobs/${'x'.repeat(160)}`;
    for (const viewport of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
      { width: 320, height: 568 },
    ]) {
      await page.setViewportSize(viewport);
      const trigger = page.getByRole('button', {
        name: `긴 텍스트 ${name}`,
        exact: true,
      });
      await trigger.click();
      const modal = page.getByRole(role);
      const title = modal.getByRole('heading');
      const description = modal.locator('header p');
      const bodyName = modal.getByText(jobName, { exact: true });
      const bodyUrl = modal.getByText(url, { exact: true });

      for (const text of [title, description, bodyName, bodyUrl]) {
        await expect(text).toBeVisible();
        expect(
          await text.evaluate(
            (element) => element.scrollWidth <= element.clientWidth,
          ),
        ).toBe(true);
      }
      await expect(title).toHaveText(`${jobName} ${url}`);
      await expect(description).toHaveText(`${jobName} ${url}`);

      const actions = modal.locator('footer').getByRole('button');
      await expect(actions).toHaveCount(role === 'alertdialog' ? 2 : 1);
      for (const action of await actions.all()) {
        await expect(action).toBeInViewport({ ratio: 1 });
        expect(
          await action.evaluate((element) => {
            const button = element.getBoundingClientRect();
            const panel = element
              .closest('[role="dialog"], [role="alertdialog"]')!
              .getBoundingClientRect();
            return (
              button.top >= panel.top &&
              button.bottom <= panel.bottom &&
              button.left >= panel.left &&
              button.right <= panel.right
            );
          }),
        ).toBe(true);
      }
      expect(
        await bodyUrl.evaluate(
          (element) => element.parentElement!.clientHeight,
        ),
      ).toBeGreaterThan(0);
      await bodyUrl.scrollIntoViewIfNeeded();
      await expect(bodyUrl).toBeInViewport();
      expect(
        await modal.evaluate((element) => {
          const rect = element.getBoundingClientRect();
          return (
            rect.left >= 0 &&
            rect.right <= window.innerWidth &&
            element.scrollWidth <= element.clientWidth
          );
        }),
      ).toBe(true);
      await page.keyboard.press('Escape');
      await expect(modal).toBeHidden();
      await expect(trigger).toBeFocused();
    }
  });
}

for (const [name, role] of [
  ['Dialog', 'dialog'],
  ['AlertDialog', 'alertdialog'],
  ['Drawer', 'dialog'],
] as const) {
  test(`${name} 넘친 영역의 키보드 스크롤 및 포커스 순서`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page
      .getByRole('button', { name: `긴 텍스트 ${name}`, exact: true })
      .click();
    const modal = page.getByRole(role);
    const isAlert = role === 'alertdialog';
    const header = modal.locator(isAlert ? 'header' : 'header > div');
    const body = modal.locator('header + div');
    const initial = modal.getByRole('button', {
      name: isAlert ? '취소' : '닫기',
    });
    await expect(header).toHaveAttribute('tabindex', '0');
    await expect(initial).toBeFocused();

    if (isAlert) {
      await expect(body).toHaveAttribute('tabindex', '0');
      await page.keyboard.press('Tab');
      await expect(modal.getByRole('button', { name: '확인' })).toBeFocused();
      await page.keyboard.press('Tab');
    } else {
      await page.keyboard.press('Shift+Tab');
    }
    await expectKeyboardScrollToEnd(page, header);
    await page.keyboard.press('Tab');
    if (isAlert) {
      await expectKeyboardScrollToEnd(page, body);
      await page.keyboard.press('Tab');
    }
    await expect(initial).toBeFocused();
  });

  test(`${name} 크기와 내용 변화에 따른 스크롤 영역 재판단`, async ({
    page,
  }) => {
    const roomy = { width: 1440, height: 1200 };
    await page.setViewportSize(roomy);
    await page
      .getByRole('button', { name: `긴 텍스트 ${name}`, exact: true })
      .click();
    const modal = page.getByRole(role);
    const isAlert = role === 'alertdialog';
    const header = modal.locator(isAlert ? 'header' : 'header > div');
    const body = modal.locator('header + div');
    const areas = isAlert ? [header, body] : [header];
    const expectFocusable = async (focusable: boolean) => {
      for (const area of areas) {
        if (focusable) await expect(area).toHaveAttribute('tabindex', '0');
        else await expect(area).not.toHaveAttribute('tabindex');
      }
    };
    await expectFocusable(false);
    await expect(
      modal.getByRole('button', { name: isAlert ? '취소' : '닫기' }),
    ).toBeFocused();

    await page.setViewportSize({ width: 320, height: 568 });
    await expectFocusable(true);
    await page.setViewportSize(roomy);
    await expectFocusable(false);

    // Change text in place, as React does when an open modal receives new props.
    const texts = [
      modal.getByRole('heading'),
      modal.locator('header p'),
      body.locator('p').first(),
      body.locator('p').last(),
    ];
    const setTexts = async (value: string) => {
      for (const text of texts) {
        await text.evaluate((element, next) => {
          element.firstChild!.nodeValue = next;
        }, value);
      }
    };
    await setTexts('긴 내용 '.repeat(600));
    await expectFocusable(true);
    await setTexts('짧은 내용');
    await expectFocusable(false);
  });
}

test('Badge, Spinner, InlineFeedback, EmptyState, ErrorState 표시', async ({
  page,
}) => {
  await expect(page.getByText('검토 중', { exact: true })).toBeVisible();
  const longBadge = page.getByText('길이가긴태그이름의줄바꿈과오버플로검증', {
    exact: true,
  });
  expect(
    await longBadge.evaluate(
      (element) => element.scrollWidth <= element.clientWidth,
    ),
  ).toBe(true);
  await expect(
    page.getByRole('status').filter({ hasText: '일반 로딩 표시' }),
  ).toBeVisible();
  await expect(
    page.getByRole('status').filter({ hasText: '저장 완료' }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: '필수 입력 항목을 확인해 주세요' }),
  ).toBeVisible();
  await expect(
    page.getByRole('status').filter({ hasText: '첫 지원을 준비해 볼까요?' }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: '운영 정보를 불러오지 못했습니다' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: '다시 조회' })).toBeEnabled();
});
