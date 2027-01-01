import { corsHeaders, expect, test, type Page } from './test';

const quotaError = {
  errors: [
    {
      message: '일일 AI 사용 한도(3회)를 모두 사용했습니다.',
      extensions: {
        code: 'AI_QUOTA_EXCEEDED',
        quotaUsed: 3,
        quotaLimit: 3,
        quotaResetAt: '2028-01-12T15:00:00Z',
      },
    },
  ],
};

const interviewFollowUp = {
  data: {
    chatStarInterview: {
      isComplete: false,
      nextQuestion: '어떤 역할을 맡았나요?',
      missingElements: [],
      extractionToken: null,
      remainingAiQuota: 1,
      suggestedTags: [],
      draft: null,
    },
  },
};

async function mockQuota(
  page: Page,
  { interviewFailuresAfter = 0 }: { interviewFailuresAfter?: number } = {},
) {
  let interviewCalls = 0;
  await page.route('**/graphql', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    const { query } = route.request().postDataJSON();
    const name = /(?:query|mutation) (\w+)/.exec(query)?.[1] ?? '';
    if (name === 'ChatStarInterview') {
      interviewCalls += 1;
      if (interviewCalls <= interviewFailuresAfter)
        return route.fulfill({ headers: corsHeaders, json: interviewFollowUp });
      return route.fulfill({ headers: corsHeaders, json: quotaError });
    }
    if (name === 'ExtractGithubExperience')
      return route.fulfill({ headers: corsHeaders, json: quotaError });
    return route.fallback();
  });
}

test('인터뷰 한도 초과 시 초기화 시각을 보여 주고 답변을 유지한다', async ({
  page,
}) => {
  await mockQuota(page);
  await page.goto('/experiences/new?method=interview');
  const answer = page.getByRole('textbox', { name: '답변 작성' });
  await answer.fill('결제 오류를 줄였어요.');
  await page.getByRole('button', { name: '답변 전송' }).click();

  await expect(
    page.getByText(/3\/3회.*1월 13일.*00:00.*한국 시간/),
  ).toBeVisible();
  await expect(page.getByText('기존 대화와 답변은 유지했어요.')).toBeVisible();
  await expect(
    page.getByText('오늘의 AI 이용 한도를 모두 사용했어요'),
  ).toHaveCount(1);
  await expect(answer).toHaveValue('결제 오류를 줄였어요.');
  await expect(answer).toBeDisabled();
  await page.getByRole('button', { name: '직접 작성으로 전환 →' }).click();
  await expect(page).toHaveURL(/method=manual/);
  await expect(page.getByText('결제 오류를 줄였어요.')).toBeVisible();
});

test('인터뷰 후속 질문 뒤 한도 초과 시 이전 대화와 미전송 답변을 유지한다', async ({
  page,
}) => {
  await mockQuota(page, { interviewFailuresAfter: 1 });
  await page.goto('/experiences/new?method=interview');
  const answer = page.getByRole('textbox', { name: '답변 작성' });
  await answer.fill('결제 오류를 줄였어요.');
  await page.getByRole('button', { name: '답변 전송' }).click();
  await expect(page.getByText('어떤 역할을 맡았나요?')).toBeVisible();

  await answer.fill('백엔드 API를 맡았어요.');
  await page.getByRole('button', { name: '답변 전송' }).click();

  await expect(
    page.getByText(/3\/3회.*1월 13일.*00:00.*한국 시간/),
  ).toBeVisible();
  await expect(page.getByText('결제 오류를 줄였어요.')).toBeVisible();
  await expect(page.getByText('어떤 역할을 맡았나요?')).toBeVisible();
  await expect(answer).toHaveValue('백엔드 API를 맡았어요.');
  await page.getByRole('button', { name: '직접 작성으로 전환 →' }).click();
  await expect(page).toHaveURL(/method=manual/);
  await expect(page.getByRole('textbox', { name: 'S 상황*' })).toHaveValue(
    '결제 오류를 줄였어요.\n\n백엔드 API를 맡았어요.',
  );
});

test('GitHub 추출 한도 초과 시 초기화 시각을 보여 주고 입력값을 유지한다', async ({
  page,
}) => {
  await mockQuota(page);
  await page.goto('/experiences/new?method=github');
  const url = page.getByRole('textbox', { name: '공개 저장소 URL' });
  const githubId = page.getByRole('textbox', { name: '본인 GitHub ID' });
  await url.fill('https://github.com/octo/app');
  await githubId.fill('octo');
  await page.getByRole('button', { name: '추출하기' }).click();

  await expect(
    page.getByText(/3\/3회.*1월 13일.*00:00.*한국 시간/),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: '오늘의 AI 이용 한도를 모두 사용했어요',
    }),
  ).toHaveCount(1);
  await expect(url).toHaveValue('https://github.com/octo/app');
  await expect(githubId).toHaveValue('octo');
  await expect(
    page.getByRole('button', { name: 'AI STAR 인터뷰' }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: '직접 작성' }).click();
  const leaveDialog = page.getByRole('alertdialog');
  await expect(leaveDialog).toBeVisible();
  await leaveDialog.getByRole('button', { name: '나가기' }).click();
  await expect(page).toHaveURL(/method=manual/);
});
