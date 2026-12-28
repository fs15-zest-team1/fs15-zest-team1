import 'reflect-metadata';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import request from 'supertest';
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
import type { Db } from '../src/db/db.module.js';
import * as schema from '../src/db/schema/index.js';
import { testEnv } from './test-env.js';

const connectionString = testEnv.TEST_DATABASE_URL;

const ME = `query {
  me { nickname preferredCategory githubUsername oauthAccount { provider providerUsername } }
}`;
const UPDATE = `mutation ($input: UpdateProfileInput!) {
  updateProfile(input: $input) { nickname preferredCategory githubUsername }
}`;

describe.skipIf(!connectionString)('Account (e2e)', () => {
  const { oauthAccounts, refreshTokens, users } = schema;
  let app: INestApplication;
  let pool: Pool;
  let db: Db;
  let userId: string;
  let accessToken: string;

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
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  }, 30000);

  afterAll(async () => {
    await app?.close();
    await pool?.end();
    vi.unstubAllEnvs();
  });

  beforeEach(async () => {
    userId = randomUUID();
    await db.insert(users).values({
      id: userId,
      email: `${userId}@example.invalid`,
      nickname: '이전 이름',
    });
    accessToken = app
      .get(JwtService, { strict: false })
      .sign({ sub: userId, role: 'USER' });
  });

  afterEach(async () => {
    await db.delete(users).where(eq(users.id, userId));
  });

  async function connect(provider: 'GOOGLE' | 'GITHUB') {
    await db.insert(oauthAccounts).values({
      userId,
      provider,
      providerAccountId: userId,
      providerUsername: provider === 'GITHUB' ? 'octocat' : null,
    });
  }

  async function graphql(query: string, variables?: object) {
    const res = await request(app.getHttpServer())
      .post('/graphql')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ query, variables });
    return res.body;
  }

  describe('프로필', () => {
    it('Google 로그인 회원은 GitHub ID까지 바꾸고 비울 수 있다', async () => {
      await connect('GOOGLE');
      const input = {
        nickname: '  새 이름 ',
        preferredCategory: 'DATA',
        githubUsername: 'octo-cat',
      };
      expect((await graphql(UPDATE, { input })).data.updateProfile).toEqual({
        nickname: '새 이름',
        preferredCategory: 'DATA',
        githubUsername: 'octo-cat',
      });

      await graphql(UPDATE, { input: { githubUsername: '' } });
      expect((await graphql(ME)).data.me).toEqual({
        nickname: '새 이름',
        preferredCategory: 'DATA',
        githubUsername: null,
        oauthAccount: { provider: 'GOOGLE', providerUsername: null },
      });
    });

    it('GitHub 로그인 회원은 GitHub ID를 바꿀 수 없다', async () => {
      await connect('GITHUB');
      const input = { nickname: '새 이름', githubUsername: 'someone' };
      const { errors } = await graphql(UPDATE, { input });
      expect(errors[0].extensions.code).toBe('VALIDATION_ERROR');
      expect(errors[0].extensions.fieldErrors).toHaveProperty('githubUsername');

      const { me } = (await graphql(ME)).data;
      expect(me.nickname).toBe('이전 이름');
      expect(me.oauthAccount.providerUsername).toBe('octocat');
    });

    it.each([
      ['nickname', '   '],
      ['nickname', null],
      ['nickname', '가'.repeat(51)],
      ['githubUsername', 'https://github.com/octocat'],
      ['githubUsername', 'a'.repeat(40)],
      ['githubUsername', `a${'-a'.repeat(20)}`],
    ])('잘못된 %s(%s)는 거절한다', async (field, value) => {
      const { errors } = await graphql(UPDATE, { input: { [field]: value } });
      expect(errors[0].extensions.fieldErrors).toHaveProperty(field);
    });
  });

  describe('토큰 갱신', () => {
    let familyId: string;

    async function startSession() {
      familyId = randomUUID();
      const token = randomUUID();
      await db.insert(refreshTokens).values({
        userId,
        familyId,
        tokenHash: createHash('sha256').update(token).digest('hex'),
        expiresAt: new Date(Date.now() + 60_000),
      });
      return token;
    }

    async function refresh(token: string) {
      const res = await request(app.getHttpServer())
        .post('/auth/refresh')
        .set('Cookie', `zest_rt=${token}`);
      const cookie: string = res.headers['set-cookie'][0];
      return {
        status: res.status,
        token: cookie.split(';')[0].replace('zest_rt=', ''),
      };
    }

    const passGrace = () =>
      db
        .update(refreshTokens)
        .set({ revokedAt: new Date(Date.now() - 11_000) })
        .where(eq(refreshTokens.familyId, familyId));

    it('갱신할 때마다 새 토큰을 준다', async () => {
      const first = await startSession();
      const second = await refresh(first);
      expect(second.status).toBe(200);
      expect(second.token).not.toBe(first);
      expect((await refresh(second.token)).status).toBe(200);
    });

    const countActive = () =>
      db.$count(
        refreshTokens,
        and(
          eq(refreshTokens.familyId, familyId),
          isNull(refreshTokens.revokedAt),
        ),
      );

    it('방금 교체된 토큰이 한 번 더 와도 로그인을 유지하고 유효한 토큰은 하나만 둔다', async () => {
      const first = await startSession();
      const [a, b] = await Promise.all([refresh(first), refresh(first)]);
      expect([a.status, b.status]).toEqual([200, 200]);
      expect(await countActive()).toBe(1);

      // 어느 응답의 쿠키가 남았든 로그인이 이어진다.
      expect((await refresh(a.token)).status).toBe(200);
      expect((await refresh(b.token)).status).toBe(200);
      expect(await countActive()).toBe(1);
    });

    it('유예 중에 토큰이 탈취됐어도 원래 토큰을 쓰면 모두 끊는다', async () => {
      const first = await startSession();
      const owner = await refresh(first);
      const thief = await refresh(first);
      expect(thief.status).toBe(200);
      await db
        .update(refreshTokens)
        .set({ revokedAt: new Date(Date.now() - 11_000) })
        .where(
          and(
            eq(refreshTokens.familyId, familyId),
            isNotNull(refreshTokens.revokedAt),
          ),
        );

      expect((await refresh(owner.token)).status).toBe(401);
      expect((await refresh(thief.token)).status).toBe(401);
    });

    it('교체된 지 오래된 토큰이 오면 이어진 로그인을 모두 끊는다', async () => {
      const first = await startSession();
      await refresh(first);
      await passGrace();
      const [active] = await db
        .insert(refreshTokens)
        .values({
          userId,
          familyId,
          tokenHash: randomUUID(),
          expiresAt: new Date(Date.now() + 60_000),
        })
        .returning();

      expect((await refresh(first)).status).toBe(401);
      const [row] = await db
        .select()
        .from(refreshTokens)
        .where(eq(refreshTokens.id, active.id));
      expect(row.revokedAt).not.toBeNull();
    });

    it('로그아웃한 뒤에는 방금 교체된 토큰도 쓸 수 없다', async () => {
      const first = await startSession();
      const second = await refresh(first);
      await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Cookie', `zest_rt=${second.token}`)
        .expect(204);
      expect((await refresh(first)).status).toBe(401);
      expect((await refresh(second.token)).status).toBe(401);
    });
  });
});
