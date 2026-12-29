import { describe, expect, it } from 'vitest';
import { testEnvSchema } from './test-env.js';

describe('test database environment', () => {
  it('allows an unset URL without loading server environment configuration', () => {
    expect(testEnvSchema.parse({})).toEqual({});
  });

  it.each(['true', '1'])('requires a test database in CI (%s)', (CI) => {
    const missing = testEnvSchema.safeParse({ CI });
    expect(missing.error?.issues[0].path).toEqual(['TEST_DATABASE_URL']);
    const url = 'postgres://tester:fixture@127.0.0.1:5433/zst57_test';
    expect(
      testEnvSchema.parse({ CI, TEST_DATABASE_URL: url }).TEST_DATABASE_URL,
    ).toBe(url);
  });

  it('allows an unset URL when CI is explicitly disabled', () => {
    expect(testEnvSchema.safeParse({ CI: 'false' }).success).toBe(true);
  });

  it.each([
    'postgres://tester:fixture@127.0.0.1:5433/zst57_test',
    'postgresql://tester:fixture@127.0.0.1:5433/zst57_test_local_2',
  ])('accepts a dedicated loopback test database URL', (url) => {
    expect(testEnvSchema.parse({ TEST_DATABASE_URL: url })).toEqual({
      TEST_DATABASE_URL: url,
    });
  });

  it.each([
    { name: 'empty setting', url: '' },
    { name: 'malformed URL', url: 'not-a-url' },
    {
      name: 'non-PostgreSQL protocol',
      url: 'http://127.0.0.1:5433/zst57_test',
    },
    { name: 'remote host', url: 'postgres://example.invalid:5433/zst57_test' },
    { name: 'localhost alias', url: 'postgres://localhost:5433/zst57_test' },
    { name: 'IPv6 loopback alias', url: 'postgres://[::1]:5433/zst57_test' },
    { name: 'missing port', url: 'postgres://127.0.0.1/zst57_test' },
    { name: 'zero port', url: 'postgres://127.0.0.1:0/zst57_test' },
    { name: 'invalid port', url: 'postgres://127.0.0.1:65536/zst57_test' },
    { name: 'production-like database', url: 'postgres://127.0.0.1:5433/zest' },
    {
      name: 'other test database',
      url: 'postgres://127.0.0.1:5433/other_test',
    },
    {
      name: 'invalid name suffix',
      url: 'postgres://127.0.0.1:5433/zst57_test_extra-env',
    },
    { name: 'empty name suffix', url: 'postgres://127.0.0.1:5433/zst57_test_' },
    {
      name: 'query override',
      url: 'postgres://127.0.0.1:5433/zst57_test?host=example.invalid',
    },
    { name: 'empty query', url: 'postgres://127.0.0.1:5433/zst57_test?' },
    { name: 'fragment', url: 'postgres://127.0.0.1:5433/zst57_test#other' },
    { name: 'empty fragment', url: 'postgres://127.0.0.1:5433/zst57_test#' },
  ])('rejects $name', ({ url }) => {
    expect(testEnvSchema.safeParse({ TEST_DATABASE_URL: url }).success).toBe(
      false,
    );
  });
});
