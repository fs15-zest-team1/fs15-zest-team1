import { corsHeaders, expect, me, test, type Page } from './test';

async function mockConsent(page: Page, agreed = false) {
  const calls: string[] = [];
  const state = { agreed, failNext: false };
  await page.route('**/graphql', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    const { query } = route.request().postDataJSON();
    const name = /(?:query|mutation) (\w+)/.exec(query)?.[1] ?? '';
    const reply = (json: object) =>
      route.fulfill({ headers: corsHeaders, json });
    const fail = (code: string) =>
      reply({ errors: [{ message: '실패', extensions: { code } }] });
    if (name !== 'Me') calls.push(name);

    if (name === 'Me')
      return reply({
        data: {
          me: {
            ...me,
            aiConsentAt: state.agreed ? me.aiConsentAt : null,
            hasValidAiConsent: state.agreed,
          },
        },
      });
    if (name === 'GrantAiConsent' || name === 'RevokeAiConsent') {
      if (state.failNext) {
        state.failNext = false;
        return fail('INTERNAL_SERVER_ERROR');
      }
      state.agreed = name === 'GrantAiConsent';
      return reply({
        data: { grantAiConsent: { id: 'u1' }, revokeAiConsent: { id: 'u1' } },
      });
    }
    if (name === 'ChatStarInterview') {
      if (!state.agreed) return fail('AI_CONSENT_REQUIRED');
      return reply({
        data: {
          chatStarInterview: {
            isComplete: false,
            nextQuestion: '어떤 역할을 맡았나요?',
            missingElements: [],
            extractionToken: null,
            remainingAiQuota: 29,
            suggestedTags: [],
            draft: null,
          },
        },
      });
    }
    if (name === 'ExtractGithubExperience' || name === 'SuggestExperienceTags')
      return fail(state.agreed ? 'AI_UPSTREAM_ERROR' : 'AI_CONSENT_REQUIRED');
    return reply({ data: { tags: [] } });
  });
  return { calls, state };
}

const requests = (calls: string[], name: string) =>
  calls.filter((call) => call === name).length;

const consentDialog = (page: Page) =>
  page.getByRole('dialog', { name: '외부 AI 이용 동의' });

async function sendAnswer(page: Page) {
  await page.goto('/experiences/new?method=interview');
  const answer = page.getByRole('textbox', { name: '답변 작성' });
  await answer.fill('결제 오류를 줄였어요.');
  await page.getByRole('button', { name: '답변 전송' }).click();
  await expect(consentDialog(page)).toBeVisible();
  return answer;
}

test('동의하면 보내려던 인터뷰 답변을 이어서 보낸다', async ({ page }) => {
  const { calls } = await mockConsent(page);
  await sendAnswer(page);
  await page.getByRole('button', { name: '동의하기' }).click();
  await expect(page.getByText('어떤 역할을 맡았나요?')).toBeVisible();
  await expect(consentDialog(page)).toBeHidden();
  expect(calls.filter((name) => name !== 'Tags')).toEqual([
    'ChatStarInterview',
    'GrantAiConsent',
    'ChatStarInterview',
  ]);
});

test('동의 저장에 실패하면 AI를 부르지 않고 다시 시도할 수 있다', async ({
  page,
}) => {
  const { calls, state } = await mockConsent(page);
  await sendAnswer(page);
  state.failNext = true;
  const agree = page.getByRole('button', { name: '동의하기' });
  await agree.click();
  await expect(page.getByText('동의를 저장하지 못했어요')).toBeVisible();
  expect(calls.filter((name) => name === 'ChatStarInterview')).toHaveLength(1);
  await agree.click();
  await expect(page.getByText('어떤 역할을 맡았나요?')).toBeVisible();
});

test('창을 닫으면 작성하던 답변을 그대로 둔다', async ({ page }) => {
  const { calls } = await mockConsent(page);
  const answer = await sendAnswer(page);
  await consentDialog(page).getByRole('button', { name: '닫기' }).click();
  await expect(consentDialog(page)).toBeHidden();
  await expect(answer).toHaveValue('결제 오류를 줄였어요.');
  await expect(answer).toBeEnabled();
  await expect(page.getByText('추가 질문을 만들지 못했어요')).toBeHidden();
  expect(calls).not.toContain('GrantAiConsent');
});

test('동의 없이 직접 작성하면 답변을 가지고 작성 화면으로 간다', async ({
  page,
}) => {
  const { calls } = await mockConsent(page);
  await sendAnswer(page);
  await page.getByRole('button', { name: '동의 없이 직접 작성' }).click();
  await expect(page).toHaveURL(/method=manual/);
  await expect(page.getByText('결제 오류를 줄였어요.')).toBeVisible();
  expect(calls).not.toContain('GrantAiConsent');
});

test('뒤로 가면 동의 창을 닫는다', async ({ page }) => {
  const { calls } = await mockConsent(page);
  await sendAnswer(page);
  await page.evaluate(() =>
    window.dispatchEvent(new PopStateEvent('popstate')),
  );
  await expect(consentDialog(page)).toBeHidden();
  expect(calls).not.toContain('GrantAiConsent');
});

test('GitHub 추출도 닫으면 입력을 두고, 동의하면 이어서 한다', async ({
  page,
}) => {
  const { calls } = await mockConsent(page);
  await page.goto('/experiences/new?method=github');
  await page
    .getByRole('textbox', { name: '공개 저장소 URL' })
    .fill('https://github.com/octo/app');
  await page.getByRole('textbox', { name: '본인 GitHub ID' }).fill('octo');
  const extract = page.getByRole('button', { name: '추출하기' });
  await extract.click();
  await consentDialog(page).getByRole('button', { name: '닫기' }).click();
  await expect(extract).toBeEnabled();
  expect(requests(calls, 'ExtractGithubExperience')).toBe(1);

  await extract.click();
  await page.getByRole('button', { name: '동의하기' }).click();
  await expect.poll(() => requests(calls, 'ExtractGithubExperience')).toBe(3);
  await expect(consentDialog(page)).toBeHidden();
});

test('태그 추천도 동의하면 이어서 하고, 닫으면 실패로 보지 않는다', async ({
  page,
}) => {
  const { calls } = await mockConsent(page);
  await page.goto('/experiences/new?method=manual');
  await page
    .getByRole('textbox', { name: /제목|경험명/ })
    .first()
    .fill('제목');
  for (const box of await page.locator('main textarea').all())
    await box.fill('내용');
  const recommend = page.getByRole('button', { name: 'AI 태그 추천' });
  await recommend.click();
  await consentDialog(page).getByRole('button', { name: '닫기' }).click();
  await expect(recommend).toBeEnabled();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await recommend.click();
  await page.getByRole('button', { name: '동의하기' }).click();
  await expect.poll(() => requests(calls, 'SuggestExperienceTags')).toBe(3);
  await expect(consentDialog(page)).toBeHidden();
});

test('계정 설정의 개인정보에서 동의를 철회한다', async ({ page }) => {
  const { state } = await mockConsent(page, true);
  await page.goto('/experiences/new?method=manual');
  await page
    .getByRole('complementary', { name: '회원 작업 공간' })
    .getByRole('button', { name: '서지안 내 계정' })
    .click();
  await page.getByRole('button', { name: '계정 설정' }).click();
  const dialog = page.getByRole('dialog', { name: '계정 설정' });
  const nickname = dialog.getByRole('textbox', { name: '닉네임' });
  await nickname.fill('저장 전 이름');
  await dialog.getByRole('button', { name: '개인정보' }).click();
  await expect(dialog.getByText('동의함 · 2026년 12월 1일')).toBeVisible();

  state.failNext = true;
  const revoke = dialog.getByRole('button', { name: '동의 철회' });
  await revoke.click();
  await expect(dialog.getByText('동의를 철회하지 못했어요')).toBeVisible();
  await revoke.click();
  await expect(dialog.getByText('동의하지 않음')).toBeVisible();
  await expect(revoke).toBeHidden();

  await dialog.getByRole('button', { name: '프로필' }).click();
  await expect(nickname).toHaveValue('저장 전 이름');
});
