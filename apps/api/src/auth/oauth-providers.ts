import { z } from 'zod';
import { env } from '../env.js';

export type ProviderName = 'google' | 'github';

export type OAuthProfile = {
  provider: 'GOOGLE' | 'GITHUB';
  providerAccountId: string;
  providerUsername: string | null;
  email: string;
  nickname: string;
};

const redirectUri = (name: ProviderName) =>
  new URL(`/auth/${name}/callback`, env.API_URL).href;

async function requestJson<T>(
  schema: z.ZodType<T>,
  url: string,
  init: RequestInit,
): Promise<T> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`OAuth 요청 실패: ${res.status}`);
  return schema.parse(await res.json());
}

async function requestToken(
  url: string,
  params: Record<string, string>,
): Promise<string> {
  const { access_token } = await requestJson(
    z.object({ access_token: z.string().min(1) }),
    url,
    {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: new URLSearchParams(params),
    },
  );
  return access_token;
}

const google = {
  authorizeUrl(state: string) {
    return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: redirectUri('google'),
      response_type: 'code',
      scope: 'openid email profile',
      state,
    })}`;
  },
  async fetchProfile(code: string): Promise<OAuthProfile> {
    const token = await requestToken('https://oauth2.googleapis.com/token', {
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri('google'),
      grant_type: 'authorization_code',
      code,
    });
    const user = await requestJson(
      z.object({
        sub: z.string().min(1),
        email: z.email(),
        email_verified: z.literal(true),
        name: z.string().optional(),
      }),
      'https://openidconnect.googleapis.com/v1/userinfo',
      { headers: { Authorization: `Bearer ${token}` } },
    );
    return {
      provider: 'GOOGLE',
      providerAccountId: user.sub,
      providerUsername: null,
      email: user.email,
      nickname: user.name || user.email.split('@')[0],
    };
  },
};

const github = {
  authorizeUrl(state: string) {
    return `https://github.com/login/oauth/authorize?${new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID,
      redirect_uri: redirectUri('github'),
      scope: 'user:email',
      state,
    })}`;
  },
  async fetchProfile(code: string): Promise<OAuthProfile> {
    const token = await requestToken(
      'https://github.com/login/oauth/access_token',
      {
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        redirect_uri: redirectUri('github'),
        code,
      },
    );
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'zest',
    };
    const [user, emails] = await Promise.all([
      requestJson(
        z.object({
          id: z.number(),
          login: z.string().min(1),
          name: z.string().nullish(),
        }),
        'https://api.github.com/user',
        { headers },
      ),
      requestJson(
        z.array(
          z.object({
            email: z.email(),
            primary: z.boolean(),
            verified: z.boolean(),
          }),
        ),
        'https://api.github.com/user/emails',
        { headers },
      ),
    ]);
    const email = emails.find((e) => e.primary && e.verified)?.email;
    if (!email) throw new Error('인증된 GitHub 이메일이 없습니다.');
    return {
      provider: 'GITHUB',
      providerAccountId: String(user.id),
      providerUsername: user.login,
      email,
      nickname: user.name || user.login,
    };
  },
};

export const oauthProviders = { google, github };
