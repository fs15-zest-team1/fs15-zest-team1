export const webURL = 'http://127.0.0.1:3106';
export const apiURL = 'http://127.0.0.1:4105';

// DB 주소의 안전 검사는 apps/api/test/test-env.ts가 맡는다.
const databaseURL = process.env.TEST_DATABASE_URL ?? '';

export const apiEnv = {
  NODE_ENV: 'test' as const,
  PORT: new URL(apiURL).port,
  TEST_DATABASE_URL: databaseURL,
  DATABASE_URL: databaseURL,
  WEB_URL: webURL,
  JWT_ACCESS_SECRET: 'web-e2e-test-only-secret-value-000000',
};
