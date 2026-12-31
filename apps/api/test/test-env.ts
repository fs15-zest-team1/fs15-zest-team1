import { z } from 'zod';

export const testEnvSchema = z
  .object({
    CI: z.string().optional(),
    TEST_DATABASE_URL: z
      .url()
      .refine((value) => {
        try {
          const target = new URL(value);
          return (
            (target.protocol === 'postgres:' ||
              target.protocol === 'postgresql:') &&
            target.hostname === '127.0.0.1' &&
            Number(target.port) > 0 &&
            !value.includes('?') &&
            !value.includes('#') &&
            /^\/zst57_test(?:_[a-z0-9]+)*$/.test(target.pathname)
          );
        } catch {
          return false;
        }
      }, 'TEST_DATABASE_URL must identify a dedicated loopback zst57_test database with an explicit port and no query or fragment')
      .optional(),
  })
  .refine(
    ({ CI, TEST_DATABASE_URL }) =>
      (CI !== 'true' && CI !== '1') || TEST_DATABASE_URL !== undefined,
    {
      path: ['TEST_DATABASE_URL'],
      message: 'TEST_DATABASE_URL is required in CI to run database tests',
    },
  );

export const testEnv = testEnvSchema.parse(process.env);
