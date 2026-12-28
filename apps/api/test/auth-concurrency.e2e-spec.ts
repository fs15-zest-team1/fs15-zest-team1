import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import type { AuthRepository } from '../src/auth/auth.repository.js';
import type { AuthService } from '../src/auth/auth.service.js';
import type { OAuthProfile } from '../src/auth/oauth-providers.js';
import type { Db } from '../src/db/db.module.js';
import * as schema from '../src/db/schema/index.js';
import { testEnv } from './test-env.js';

const connectionString = testEnv.TEST_DATABASE_URL;

describe.skipIf(!connectionString)('Auth 동시 요청 (e2e)', () => {
  const { refreshTokens, users } = schema;
  let app: INestApplication;
  let pool: Pool;
  let db: Db;
  let auth: AuthService;
  let repo: AuthRepository;
  let EmailInUse: new () => Error;
  let google: OAuthProfile;

  beforeAll(async () => {
    vi.stubEnv('DATABASE_URL', connectionString);
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('WEB_URL', 'http://127.0.0.1:3000');
    vi.stubEnv('JWT_ACCESS_SECRET', 'zst17-api-test-only-secret-value-000');

    pool = new Pool({ connectionString, connectionTimeoutMillis: 5000 });
    db = drizzle(pool, { schema });
    await migrate(db, {
      migrationsFolder: fileURLToPath(new URL('../drizzle/', import.meta.url)),
    });
    const { AppModule } = await import('../src/app.module.js');
    const service = await import('../src/auth/auth.service.js');
    const repository = await import('../src/auth/auth.repository.js');
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    auth = app.get(service.AuthService, { strict: false });
    repo = app.get(repository.AuthRepository, { strict: false });
    EmailInUse = service.EmailInUseError;
  }, 30000);

  afterAll(async () => {
    await app?.close();
    await pool?.end();
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    const id = randomUUID();
    google = {
      provider: 'GOOGLE',
      providerAccountId: id,
      email: `${id}@example.invalid`,
      nickname: '동시 로그인',
      providerUsername: null,
    };
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await db.delete(users).where(eq(users.email, google.email));
  });

  /**
   * 교체를 마친 갱신이 커밋하기 전에 다른 요청이 끼어드는 순서를 만든다.
   * 끼어든 요청이 갱신의 잠금을 실제로 기다리는 것을 확인한 뒤에 커밋한다.
   */
  async function duringRefresh(
    token: string,
    interrupt: () => Promise<unknown>,
  ) {
    const replace = repo.replaceRefreshToken.bind(repo);
    let interrupted: Promise<unknown> | undefined;
    vi.spyOn(repo, 'replaceRefreshToken').mockImplementationOnce(
      async (tx, ...args) => {
        await replace(tx, ...args);
        const { rows } = await tx.execute<{ pid: number }>(
          sql`select pg_backend_pid() as pid`,
        );
        interrupted = interrupt();
        await vi.waitFor(
          async () => {
            const waiting = await pool.query(
              'SELECT 1 FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))',
              [rows[0].pid],
            );
            expect(waiting.rowCount).toBe(1);
          },
          { timeout: 5000, interval: 25 },
        );
      },
    );
    try {
      await auth.refresh(token);
    } finally {
      await interrupted;
    }
    return interrupted;
  }

  async function rotatedFamily() {
    const { user, refreshToken: old } = await auth.login(google);
    const current = (await auth.refresh(old))!.refreshToken;
    // 오래전에 교체된 토큰이어야 방금 교체된 토큰의 유예와 겹치지 않는다.
    await db
      .update(refreshTokens)
      .set({ revokedAt: sql`now() - interval '1 minute'` })
      .where(
        and(
          eq(refreshTokens.userId, user.id),
          isNotNull(refreshTokens.revokedAt),
        ),
      );
    const countActive = () =>
      db.$count(
        refreshTokens,
        and(eq(refreshTokens.userId, user.id), isNull(refreshTokens.revokedAt)),
      );
    return { old, current, countActive };
  }

  it('갱신 중에 재사용이 감지되면 새로 발급한 토큰까지 폐기한다', async () => {
    const { old, current, countActive } = await rotatedFamily();
    expect(await duringRefresh(current, () => auth.refresh(old))).toBeNull();
    expect(await countActive()).toBe(0);
  });

  it('갱신 중에 로그아웃하면 새로 발급한 토큰까지 폐기한다', async () => {
    const { old, current, countActive } = await rotatedFamily();
    await duringRefresh(current, () => auth.logout(old));
    expect(await countActive()).toBe(0);
  });

  /** 두 로그인이 모두 "가입한 회원 없음"을 확인한 뒤 회원을 만들게 한다. */
  function loginTogether(...profiles: [OAuthProfile, OAuthProfile]) {
    const exists = repo.existsActiveEmail.bind(repo);
    let waiting = 0;
    let release!: () => void;
    const both = new Promise<void>((resolve) => (release = resolve));
    vi.spyOn(repo, 'existsActiveEmail').mockImplementation(async (...args) => {
      const result = await exists(...args);
      if (++waiting === 2) release();
      await both;
      return result;
    });
    return Promise.allSettled(profiles.map((profile) => auth.login(profile)));
  }

  it('같은 계정으로 동시에 처음 로그인하면 둘 다 같은 회원이 된다', async () => {
    const results = await loginTogether(google, google);
    const ids = results.map((result) =>
      result.status === 'fulfilled' ? result.value.user.id : result.reason,
    );
    expect(ids).toEqual([expect.any(String), ids[0]]);
  });

  it('다른 소셜 계정이 같은 이메일로 동시에 가입하면 한쪽은 EMAIL_IN_USE다', async () => {
    const results = await loginTogether(google, {
      ...google,
      provider: 'GITHUB',
      providerUsername: 'octocat',
    });
    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(
      1,
    );
    const rejected = results.find((result) => result.status === 'rejected');
    expect(rejected?.reason).toBeInstanceOf(EmailInUse);
  });
});
