import { test as base, type Route } from '@playwright/test';

export { expect, type Page } from '@playwright/test';

export const corsHeaders = {
  'access-control-allow-origin': 'http://127.0.0.1:3105',
  'access-control-allow-credentials': 'true',
};

/** 갱신 때 계정을 비교하므로 실제 토큰처럼 sub를 담는다. */
export const accessTokenFor = (sub: string, version = 1) =>
  `h.${Buffer.from(JSON.stringify({ sub, version })).toString('base64url')}.s`;

export const me = {
  id: 'u1',
  email: 'jian.seo@example.com',
  nickname: '서지안',
  preferredCategory: 'DEV',
  githubUsername: null,
  aiConsentAt: '2026-12-01T03:00:00.000Z',
  hasValidAiConsent: true,
  oauthAccount: { provider: 'GOOGLE', providerUsername: null },
};

/** 사이드바의 회원 조회. 화면별 GraphQL mock은 이 요청을 route.fallback()으로 넘긴다. */
export const isMeRequest = (route: Route) =>
  /query Me\b/.test(route.request().postData() ?? '');

/** 로그인한 회원으로 화면을 여는 test. */
export const test = base.extend<{ member: void }>({
  member: [
    async ({ page }, use) => {
      await page.route('**/auth/refresh', (route) =>
        route.fulfill({
          headers: corsHeaders,
          json: { accessToken: 'member-token', expiresIn: 900 },
        }),
      );
      await page.route('**/graphql', (route) =>
        isMeRequest(route)
          ? route.fulfill({ headers: corsHeaders, json: { data: { me } } })
          : route.fallback(),
      );
      await use();
    },
    { auto: true },
  ],
});
