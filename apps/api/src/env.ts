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
    JWT_ACCESS_SECRET: z.string().min(32),
    ADMIN_EMAILS: z.string().default(''),
    ANTHROPIC_API_KEY: z.string().optional(),
    ANTHROPIC_MODEL: z.string().default('claude-haiku-5-5'),
    AI_TIMEOUT_MS: z.coerce.number().int().positive().default(60000),
    // OPEN-02: unset until the team confirms the per-experience suggestion cap.
    TAG_SUGGEST_LIMIT: z.coerce.number().int().positive().optional(),
  })
  .refine((v) => v.NODE_ENV !== 'production' || v.ANTHROPIC_API_KEY, {
    path: ['ANTHROPIC_API_KEY'],
    message: '운영 환경에서는 ANTHROPIC_API_KEY가 필요합니다.',
  });

export const env = schema.parse(process.env);
