import type { CoverLetterFieldsFragment } from '@/gql/graphql';
import { corsHeaders, expect, isMeRequest, test, type Page } from './test';

const applicationId = '00000000-0000-4000-8000-000000000001';
const base = `/applications/${applicationId}/cover-letters`;

type Question = CoverLetterFieldsFragment & { __typename: 'CoverLetter' };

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

/**
 * 문항을 메모리에 두고 서버처럼 응답한다. `fail`에 담긴 연산은 실패하고,
 * `hold`한 연산은 돌려준 함수를 부를 때까지 응답을 미룬다.
 */
async function mock(
  page: Page,
  questions: Question[],
  { isClosed = false } = {},
) {
  const held = new Map<string, Promise<void>>();
  const state = {
    questions,
    hold(operation: string) {
      let release = () => {};
      held.set(operation, new Promise((resolve) => (release = resolve)));
      return release;
    },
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
    if (extensions) {
      await held.get(operation);
      return route.fulfill({
        headers,
        json: { errors: [{ message: '서버가 알려 준 사유', extensions }] },
      });
    }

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
    await held.get(operation);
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
  state.fail.set('UpdateCoverLetter', { code: 'VALIDATION_ERROR' });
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

test('쓰는 중에 지원 건이 종료되면 글을 남기고 읽기 전용으로 바꾼다', async ({
  page,
}) => {
  const state = await mock(page, [question(1)]);
  await page.goto(`${base}/q1`);
  await answer(page).fill('사라지면 안 되는 글');
  state.fail.set('UpdateCoverLetter', { code: 'APPLICATION_CLOSED' });
  await page.getByRole('button', { name: '저장' }).click();
  await expect(page.getByText('종료된 지원 건이에요.')).toBeVisible();
  await expect(answer(page)).toHaveValue('사라지면 안 되는 글');
  await expect(answer(page)).toHaveAttribute('readonly', '');
  await expect(page.getByRole('button', { name: '저장' })).toHaveCount(0);
});

test('문항을 추가하는 중에 종료되면 창과 입력을 남긴다', async ({ page }) => {
  const state = await mock(page, [question(1)]);
  await page.goto(`${base}/q1`);
  state.fail.set('CreateCoverLetter', { code: 'APPLICATION_CLOSED' });
  await page.getByRole('button', { name: '문항 추가' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('문항').fill('새 문항');
  await dialog.getByRole('button', { name: '추가' }).click();
  await expect(dialog.getByText('서버가 알려 준 사유')).toBeVisible();
  await expect(dialog.getByLabel('문항')).toHaveValue('새 문항');
  await expect(dialog.getByRole('button', { name: '추가' })).toBeDisabled();

  await dialog.getByRole('button', { name: '취소' }).click();
  await expect(page.getByText('종료된 지원 건이에요.')).toBeVisible();
  for (const name of ['저장', '문항 추가', '문항 수정'])
    await expect(page.getByRole('button', { name })).toHaveCount(0);
});

test('목록을 다시 불러오지 못해도 추가하고 삭제한 결과를 보여 준다', async ({
  page,
}) => {
  const state = await mock(page, [question(1)]);
  await page.goto(`${base}/q1`);
  await expect(answer(page)).toBeVisible();
  state.fail.set('CoverLetters', { code: 'INTERNAL_SERVER_ERROR' });

  await page.getByRole('button', { name: '문항 추가' }).click();
  await page.getByRole('dialog').getByLabel('문항').fill('문항 내용 2');
  await page.getByRole('button', { name: '추가', exact: true }).click();
  await expect(page).toHaveURL(`${base}/q2`);
  await expect(answer(page, 2)).toBeVisible();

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

test('저장하는 동안 원래 글로 되돌려도 나가기 전에 묻는다', async ({
  page,
}) => {
  const state = await mock(page, [question(1), question(2)]);
  await page.goto(`${base}/q1`);
  const release = state.hold('UpdateCoverLetter');
  await answer(page).fill('저장할 글');
  await page.getByRole('button', { name: '저장' }).click();
  await answer(page).fill('');
  await page.getByRole('link', { name: '문항 2' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  release();
});

test('늦게 끝난 조회가 방금 저장한 글을 덮지 않는다', async ({ page }) => {
  const state = await mock(page, [question(1), question(2)]);
  await page.goto(`${base}/q1`);
  await expect(answer(page)).toBeVisible();
  // 캐시가 오래되면 문항을 옮길 때 뒤에서 다시 조회한다.
  await page.clock.install();
  await page.clock.fastForward('02:00');
  const release = state.hold('CoverLetters');
  await page.getByRole('link', { name: '문항 2' }).click();
  await answer(page, 2).fill('방금 저장한 글');
  await expect
    .poll(
      () => state.calls.filter((c) => c.operation === 'CoverLetters').length,
    )
    .toBe(2);
  await page.getByRole('button', { name: '저장' }).click();
  await expect(
    page.getByText('저장됨').filter({ visible: true }),
  ).toBeVisible();
  release();
  await page.waitForTimeout(500);
  await expect(answer(page, 2)).toHaveValue('방금 저장한 글');
});

test('나간 뒤에 저장이 실패하면 글이 남았다고 하지 않는다', async ({
  page,
}) => {
  const state = await mock(page, [question(1), question(2)]);
  await page.goto(`${base}/q1`);
  const release = state.hold('UpdateCoverLetter');
  state.fail.set('UpdateCoverLetter', { code: 'INTERNAL_SERVER_ERROR' });
  await answer(page).fill('버린 글');
  await page.getByRole('button', { name: '저장' }).click();
  await page.getByRole('link', { name: '문항 2' }).click();
  await page.getByRole('button', { name: '나가기' }).click();
  await expect(page).toHaveURL(`${base}/q2`);
  const done = page.waitForResponse(
    (r) => r.request().postData()?.includes('UpdateCoverLetter') ?? false,
  );
  release();
  await done;
  await page.waitForTimeout(500);
  await page.getByRole('link', { name: '문항 1' }).click();
  await expect(answer(page)).toHaveValue('');
  await expect(page.getByText('작성한 내용은 그대로 두었어요.')).toHaveCount(0);
});

test('본문을 저장하는 동안에는 문항을 고칠 수 없다', async ({ page }) => {
  const state = await mock(page, [question(1)]);
  await page.goto(`${base}/q1`);
  const release = state.hold('UpdateCoverLetter');
  await answer(page).fill('저장할 글');
  await page.getByRole('button', { name: '저장' }).click();
  const edit = page.getByRole('button', { name: '문항 수정' });
  await expect(edit).toBeDisabled();
  release();
  await expect(edit).toBeEnabled();
});

test('추가하는 중에 뒤로 가면 새 문항으로 끌고 오지 않는다', async ({
  page,
}) => {
  const state = await mock(page, [question(1), question(2)]);
  await page.goto(`${base}/q1`);
  await page.getByRole('link', { name: '문항 2' }).click();
  await expect(answer(page, 2)).toBeVisible();
  const release = state.hold('CreateCoverLetter');
  await page.getByRole('button', { name: '문항 추가' }).click();
  await page.getByRole('dialog').getByLabel('문항').fill('문항 내용 3');
  await page.getByRole('button', { name: '추가', exact: true }).click();
  await page.goBack();
  await expect(answer(page)).toBeVisible();
  release();
  await expect(page.getByRole('heading', { name: '문항 3개' })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(`${base}/q1`);
});

test('삭제하는 중에 뒤로 가면 첫 문항으로 끌고 오지 않는다', async ({
  page,
}) => {
  const state = await mock(page, [question(1), question(2)]);
  await page.goto(`${base}/q1`);
  await page.getByRole('link', { name: '문항 2' }).click();
  await expect(answer(page, 2)).toBeVisible();
  const release = state.hold('DeleteCoverLetter');
  await page.getByRole('button', { name: '문항 수정' }).click();
  await page.getByRole('button', { name: '문항 삭제' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: '삭제' })
    .click();
  await page.goBack();
  await expect(answer(page)).toBeVisible();
  release();
  await expect(page.getByRole('heading', { name: '문항 1개' })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(`${base}/q1`);

  // 지운 문항으로 다시 가면 첫 문항을 보여 준다.
  await page.goForward();
  await expect(page).toHaveURL(base);
  await expect(answer(page)).toBeVisible();
});

/** 지원 건 상세를 그리는 데 필요한 최소 응답. */
const detailApplication = {
  __typename: 'Application',
  id: applicationId,
  currentStatus: 'INTERESTED',
  isClosed: false,
  notes: null,
  statusHistories: [],
  schedules: [],
  jobPosting: {
    __typename: 'JobPosting',
    id: 'j1',
    companyName: '모노랩',
    positionTitle: '프론트엔드 엔지니어',
  },
};

test('추가하는 중에 상세로 돌아가도 저장되면 작성 중으로 바뀐다', async ({
  page,
}) => {
  const state = await mock(page, []);
  // 상세 화면이 읽는 두 조회는 이 테스트에서만 따로 응답한다.
  await page.route('**/graphql', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    const { query } = route.request().postDataJSON();
    const operation = /(?:query|mutation)\s+(\w+)/.exec(query)![1]!;
    if (operation === 'ApplicationDetailPage')
      return route.fulfill({
        headers: corsHeaders,
        json: { data: { application: detailApplication } },
      });
    if (operation === 'ApplicationCoverLetterState')
      return route.fulfill({
        headers: corsHeaders,
        json: { data: { coverLetters: state.questions } },
      });
    return route.fallback();
  });
  await page.goto(`/applications/${applicationId}`);
  await page.getByRole('link', { name: '작성 시작' }).click();
  await page.getByRole('button', { name: '문항 추가' }).click();
  const stored = state.questions;
  const release = state.hold('CreateCoverLetter');
  await page.getByRole('dialog').getByLabel('문항').fill('문항 내용 1');
  await page.getByRole('button', { name: '추가', exact: true }).click();
  await expect.poll(() => state.questions.length).toBe(1);
  // 서버에 아직 반영되기 전에 상세가 읽은 상황을 만든다.
  const created = state.questions;
  state.questions = stored;
  // 캐시가 먼저 보일 수 있어, 돌아온 뒤의 조회가 빈 목록을 받았는지 확인한다.
  const staleRead = page.waitForResponse((response) =>
    Boolean(
      response.request().postData()?.includes('ApplicationCoverLetterState'),
    ),
  );
  await page.goBack();
  await (await staleRead).finished();
  await expect(page.getByRole('link', { name: '작성 시작' })).toBeVisible();
  state.questions = created;
  release();
  await expect(page.getByRole('link', { name: '작성 계속' })).toBeVisible();
});
