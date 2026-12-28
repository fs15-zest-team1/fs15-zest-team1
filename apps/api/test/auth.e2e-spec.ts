import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { env } from '../src/env.js';

const loginError = (returnTo?: string) =>
  `${new URL('/login', env.WEB_URL).href}?error=OAUTH_FAILED${
    returnTo ? `&returnTo=${encodeURIComponent(returnTo)}` : ''
  }`;

describe('Auth (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  async function start(returnTo: string) {
    const res = await request(app.getHttpServer())
      .get('/auth/google')
      .query({ returnTo })
      .expect(302);
    return {
      state: new URL(res.headers.location).searchParams.get('state'),
      cookie: res.headers['set-cookie'][0],
    };
  }

  it('소셜 로그인 주소로 보내고 state를 HttpOnly 쿠키에 저장한다', async () => {
    const { state, cookie } = await start('/jobs/1');
    expect(state).toBeTruthy();
    expect(cookie).toContain(`zest_oauth_state=${state}.`);
    expect(cookie).toContain('HttpOnly');
  });

  it('지원하지 않는 소셜은 404를 반환한다', async () => {
    await request(app.getHttpServer()).get('/auth/naver').expect(404);
  });

  it('state가 다르면 로그인 화면으로 돌려보낸다', async () => {
    const { cookie } = await start('/jobs/1');
    const res = await request(app.getHttpServer())
      .get('/auth/google/callback')
      .query({ code: 'code', state: 'wrong' })
      .set('Cookie', cookie.split(';')[0])
      .expect(302);
    expect(res.headers.location).toBe(loginError('/jobs/1'));
  });

  it.each(['//evil.com', '/\\evil.com', 'https://evil.com'])(
    '외부 주소 %s로는 복귀하지 않는다',
    async (returnTo) => {
      const { cookie } = await start(returnTo);
      const res = await request(app.getHttpServer())
        .get('/auth/google/callback')
        .set('Cookie', cookie.split(';')[0])
        .expect(302);
      expect(res.headers.location).toBe(loginError());
    },
  );

  it('refresh 쿠키가 없으면 401을 반환한다', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/refresh')
      .expect(401);
    expect(res.body.code).toBe('UNAUTHENTICATED');
  });

  it('쿠키 없이 로그아웃해도 204를 반환한다', async () => {
    await request(app.getHttpServer()).post('/auth/logout').expect(204);
  });
});
