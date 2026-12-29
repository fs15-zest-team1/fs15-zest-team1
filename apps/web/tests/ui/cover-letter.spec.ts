import { corsHeaders, expect, isMeRequest, test, type Page } from './test';

const applicationId = '00000000-0000-4000-8000-000000000001';
const base = `/applications/${applicationId}/cover-letters`;

type Question = {
  __typename: 'CoverLetter';
  id: string;
  questionOrder: number;
  questionText: string;
  charLimit: number;
  includeSpaces: boolean;
  content: string;
};

const question = (order: number, overrides: Partial<Question> = {}) => ({
  __typename: 'CoverLetter' as const,
  id: `q${order}`,
  questionOrder: order,
  questionText: `문항 내용 ${order}`,
  charLimit: 10,
  includeSpaces: true,
  content: '',
  ...overrides,
});

/** 문항을 메모리에 두고 서버처럼 응답한다. `fail`에 담긴 연산은 실패한다. */
async function mock(
  page: Page,
  questions: Question[],
  { isClosed = false } = {},
) {
  const state = {
    questions,
    fail: new Map<string, object>(),
    calls: [] as { operation: string; variables: Record<string, unknown> }[],
  };
  await page.route('**/graphql', async (route) => {
    const headers = {
      ...corsHeaders,
      'access-control-allow-headers': 'content-type,authorization',
    };
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers });
    if (isMeRequest(route)) return route.fallback();
    const { query, variables } = route.request().postDataJSON();
    const operation = /(?:query|mutation)\s+(\w+)/.exec(query)![1]!;
    state.calls.push({ operation, variables });
    const extensions = state.fail.get(operation);
    if (extensions)
      return route.fulfill({
        headers,
        json: { errors: [{ message: '서버가 알려 준 사유', extensions }] },
      });

    let data: object;
    if (operation === 'CreateCoverLetter') {
      const created = question(state.questions.length + 1, variables.input);
      state.questions = [...state.questions, created];
      data = { createCoverLetter: created };
    } else if (operation === 'UpdateCoverLetter') {
      state.questions = state.questions.map((item) =>
        item.id === variables.id ? { ...item, ...variables.input } : item,
      );
      data = {
        updateCoverLetter: state.questions.find(
          (item) => item.id === variables.id,
        ),
      };
    } else if (operation === 'DeleteCoverLetter') {
      state.questions = state.questions
        .filter((item) => item.id !== variables.id)
        .map((item, index) => ({ ...item, questionOrder: index + 1 }));
      data = { deleteCoverLetter: true };
    } else {
      data = {
        application: {
          __typename: 'Application',
          id: applicationId,
          isClosed,
          jobPosting: {
            __typename: 'JobPosting',
            id: 'j1',
            companyName: '모노랩',
            positionTitle: '프론트엔드 엔지니어',
          },
        },
        coverLetters: state.questions,
      };
    }
    await route.fulfill({ headers, json: { data } });
  });
  return state;
}

const answer = (page: Page, order = 1) =>
  page.getByRole('textbox', { name: `문항 내용 ${order}` });

test('첫 문항을 추가하면 그 문항의 작성 화면으로 이동한다', async ({
  page,
}) => {
  const state = await mock(page, []);
  await page.goto(base);
  await expect(page.getByText('아직 문항이 없어요')).toBeVisible();

  await page.getByRole('button', { name: '문항 추가' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('목표 글자 수')).toHaveValue('700');
  await dialog.getByRole('button', { name: '추가' }).click();
  await expect(dialog.getByText('문항을 입력해 주세요.')).toBeVisible();

  await dialog.getByLabel('문항').fill('  문항 내용 1  ');
  await dialog.getByRole('button', { name: '추가' }).click();
  await expect(page).toHaveURL(`${base}/q1`);
  await expect(answer(page)).toBeVisible();
  expect(
    state.calls.find(({ operation }) => operation === 'CreateCoverLetter')
      ?.variables,
  ).toEqual({
    applicationId,
    input: { questionText: '문항 내용 1', charLimit: 700 },
  });
});

test('글자 수를 바로 세고 목표를 넘어도 저장한다', async ({ page }) => {
  const state = await mock(page, [question(1)]);
  await page.goto(base);
  await expect(page.getByRole('button', { name: '저장' })).toBeDisabled();

  await answer(page).fill('가 나\n🙂');
  await expect(page.getByText('5자 / 목표 10자')).toBeVisible();
  await page.getByRole('combobox', { name: '글자 수 집계 방식' }).click();
  await page.getByRole('option', { name: '공백 제외' }).click();
  await expect(page.getByText('3자 / 목표 10자')).toBeVisible();

  await answer(page).fill('가'.repeat(12));
  await expect(page.getByText('12자 / 목표 10자 (2자 초과)')).toBeVisible();
  await expect(page.getByText('저장 전')).toBeVisible();
  await page.getByRole('button', { name: '저장' }).click();
  await expect(page.getByText('저장됨')).toBeVisible();
  await expect(answer(page)).toHaveValue('가'.repeat(12));
  expect(state.calls.at(-1)).toEqual({
    operation: 'UpdateCoverLetter',
    variables: {
      id: 'q1',
      input: { content: '가'.repeat(12), includeSpaces: false },
    },
  });
});

test('저장에 실패해도 작성한 내용을 남긴다', async ({ page }) => {
  const state = await mock(page, [question(1)]);
  state.fail.set('UpdateCoverLetter', { code: 'APPLICATION_CLOSED' });
  await page.goto(`${base}/q1`);
  await answer(page).fill('사라지면 안 되는 글');
  await page.getByRole('button', { name: '저장' }).click();
  await expect(page.getByText('서버가 알려 준 사유')).toBeVisible();
  await expect(answer(page)).toHaveValue('사라지면 안 되는 글');
  await expect(page.getByText('저장 전')).toBeVisible();
});

test('저장하지 않고 다른 문항으로 옮기면 먼저 묻는다', async ({ page }) => {
  await mock(page, [question(1), question(2, { content: '둘째 답변' })]);
  await page.goto(`${base}/q1`);
  await answer(page).fill('쓰던 글');

  await page.getByRole('link', { name: '문항 2' }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByRole('button', { name: '취소' }).click();
  await expect(answer(page)).toHaveValue('쓰던 글');

  await page.getByRole('link', { name: '문항 2' }).click();
  await dialog.getByRole('button', { name: '나가기' }).click();
  await expect(page).toHaveURL(`${base}/q2`);
  await expect(answer(page, 2)).toHaveValue('둘째 답변');
  await expect(page.getByRole('link', { name: '문항 2' })).toHaveAttribute(
    'aria-current',
    'page',
  );

  await page.getByRole('link', { name: '문항 1' }).click();
  await expect(page).toHaveURL(`${base}/q1`);
  await expect(answer(page)).toHaveValue('');
});

test('쓰던 글이 있으면 문항을 추가하거나 고쳐도 그대로 남는다', async ({
  page,
}) => {
  await mock(page, [question(1)]);
  await page.goto(`${base}/q1`);
  await answer(page).fill('쓰던 글');

  await page.getByRole('button', { name: '문항 추가' }).click();
  await page.getByRole('dialog').getByLabel('문항').fill('새 문항');
  await page.getByRole('button', { name: '추가', exact: true }).click();
  await expect(page.getByRole('heading', { name: '문항 2개' })).toBeVisible();
  await expect(page).toHaveURL(`${base}/q1`);
  await expect(answer(page)).toHaveValue('쓰던 글');

  await page.getByRole('button', { name: '문항 수정' }).click();
  await page.getByRole('dialog').getByLabel('목표 글자 수').fill('500');
  await page.getByRole('dialog').getByRole('button', { name: '저장' }).click();
  await expect(page.getByText('4자 / 목표 500자')).toBeVisible();
  await expect(answer(page)).toHaveValue('쓰던 글');
});

test('문항을 삭제하면 첫 문항으로 돌아간다', async ({ page }) => {
  await mock(page, [question(1), question(2)]);
  await page.goto(`${base}/q2`);
  await page.getByRole('button', { name: '문항 수정' }).click();
  await page.getByRole('button', { name: '문항 삭제' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: '삭제' })
    .click();
  await expect(page).toHaveURL(base);
  await expect(page.getByRole('heading', { name: '문항 1개' })).toBeVisible();
  await expect(answer(page)).toBeVisible();
});

test('종료된 지원 건은 읽기만 할 수 있다', async ({ page }) => {
  await mock(page, [question(1, { content: '제출한 답변' })], {
    isClosed: true,
  });
  await page.goto(base);
  await expect(page.getByText('종료된 지원 건이에요.')).toBeVisible();
  await expect(answer(page)).toHaveAttribute('readonly', '');
  for (const name of ['저장', '문항 추가', '문항 수정'])
    await expect(page.getByRole('button', { name })).toHaveCount(0);
});

test('없는 지원 건과 없는 문항을 안내한다', async ({ page }) => {
  const state = await mock(page, [question(1)]);
  await page.goto(`${base}/deleted`);
  await expect(page.getByText('문항을 찾을 수 없어요')).toBeVisible();
  await page.getByRole('link', { name: '문항 목록으로 돌아가기' }).click();
  await expect(answer(page)).toBeVisible();

  state.fail.set('CoverLetters', { code: 'NOT_FOUND' });
  await page.goto(base);
  await expect(page.getByText('지원 건을 찾을 수 없어요')).toBeVisible();
});
