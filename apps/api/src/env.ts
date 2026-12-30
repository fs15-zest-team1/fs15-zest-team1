import { existsSync } from 'node:fs';
import { z } from 'zod';

if (existsSync('.env')) process.loadEnvFile();

const schema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'production', 'test'])
      .default('development'),
    PORT: z.coerce.number().default(4000),
    DATABASE_URL: z.url(),
    WEB_URL: z.url(),
    API_URL: z.url().default('http://localhost:4000'),
    JWT_ACCESS_SECRET: z.string().min(32),
    GOOGLE_CLIENT_ID: z.string().default(''),
    GOOGLE_CLIENT_SECRET: z.string().default(''),
    GITHUB_CLIENT_ID: z.string().default(''),
    GITHUB_CLIENT_SECRET: z.string().default(''),
    // Optional PAT for public GitHub API rate limits. Unauthenticated calls still work.
    GITHUB_API_TOKEN: z.preprocess(
      (value) =>
        typeof value === 'string' && value.trim() === '' ? undefined : value,
      z.string().optional(),
    ),
    GITHUB_PR_FETCH_LIMIT: z.preprocess(
      (value) =>
        typeof value === 'string' && value.trim() === '' ? undefined : value,
      z.coerce.number().int().positive().default(50),
    ),
    GITHUB_ISSUE_FETCH_LIMIT: z.preprocess(
      (value) =>
        typeof value === 'string' && value.trim() === '' ? undefined : value,
      z.coerce.number().int().positive().default(50),
    ),
    ADMIN_EMAILS: z.string().default(''),
    ANTHROPIC_API_KEY: z.string().optional(),
    ANTHROPIC_MODEL: z.string().default('claude-haiku-5-5'),
    // No version is trusted until AUTH publishes the current consent policy.
    JOB_AI_CONSENT_VERSION: z.string().trim().max(20).optional(),
    JOB_URL_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .positive()
      .max(2_147_483_647)
      .default(5000),
    JOB_URL_MAX_REDIRECTS: z.coerce.number().int().min(0).max(3).default(3),
    JOB_URL_MAX_BYTES: z.coerce.number().int().positive().default(2_097_152),
    AI_TIMEOUT_MS: z.coerce.number().int().positive().default(60000),
    // OPEN-02: unset until the team confirms the per-experience suggestion cap.
    TAG_SUGGEST_LIMIT: z.preprocess(
      (value) =>
        typeof value === 'string' && value.trim() === '' ? undefined : value,
      z.coerce.number().int().positive().optional(),
    ),
    STAR_INTERVIEW_MAX_FOLLOW_UPS: z.coerce
      .number()
      .int()
      .positive()
      .default(6),
  })
  .refine((v) => v.NODE_ENV !== 'production' || v.ANTHROPIC_API_KEY, {
    path: ['ANTHROPIC_API_KEY'],
    message: '운영 환경에서는 ANTHROPIC_API_KEY가 필요합니다.',
  })
  .refine(
    (v) =>
      v.NODE_ENV !== 'production' ||
      (v.API_URL.startsWith('https://') &&
        v.GOOGLE_CLIENT_ID &&
        v.GOOGLE_CLIENT_SECRET &&
        v.GITHUB_CLIENT_ID &&
        v.GITHUB_CLIENT_SECRET),
    {
      path: ['API_URL'],
      message:
        '운영 환경에서는 https API_URL과 Google·GitHub OAuth 값이 필요합니다.',
    },
  );

export const env = schema.parse(process.env);
