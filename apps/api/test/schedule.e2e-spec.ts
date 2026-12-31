import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { inArray } from 'drizzle-orm';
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
import type { ApplicationStatus } from '@/application/application-status.js';
import { startOfSeoulDay } from '@/application/application-schedule-date.js';
import type { Db } from '@/db/db.module.js';
import * as schema from '@/db/schema/index.js';
import { testEnv } from './test-env.js';

const connectionString = testEnv.TEST_DATABASE_URL;

const SCHEDULES = `
  query ($filter: ScheduleFilterInput) {
    schedules(filter: $filter) { title companyName dDay }
  }
`;
const DASHBOARD = `
  query {
    dashboardSummary {
      applicationStats { totalCount activeCount closedCount }
      upcomingSchedules { title }
      undecidedSchedules { title }
      expiringCertifications { name daysUntilExpiry }
    }
  }
`;
const DAY = 24 * 60 * 60 * 1000;

// Opt in with an isolated loopback PostgreSQL database named zst57_test[_...].
describe.skipIf(!connectionString)('Schedule list and dashboard API', () => {
  const { applications, applicationSchedules, jobPostings, users } = schema;
  let app: INestApplication;
  let pool: Pool;
  let db: Db;
  let ownerId: string;
  let strangerId: string;
  let token: string;
  let adminToken: string;

  beforeAll(async () => {
    if (!connectionString) throw new Error('TEST_DATABASE_URL is required');
    // Stubbed before the dynamic import so that .env never selects another DB.
    vi.stubEnv('DATABASE_URL', connectionString);
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('WEB_URL', 'http://127.0.0.1:3000');
    vi.stubEnv('JWT_ACCESS_SECRET', 'zst63-api-test-only-secret-value-000');

    pool = new Pool({ connectionString, connectionTimeoutMillis: 5000 });
    db = drizzle(pool, { schema });
    await migrate(db, {
      migrationsFolder: fileURLToPath(new URL('../drizzle/', import.meta.url)),
    });

    const { AppModule } = await import('@/app.module.js');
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
    ownerId = randomUUID();
    strangerId = randomUUID();
    await db.insert(users).values(
      [ownerId, strangerId].map((id) => ({
        id,
        email: `${id}@example.invalid`,
        nickname: 'Fixture',
      })),
    );
    const jwt = app.get(JwtService, { strict: false });
    token = jwt.sign({ sub: ownerId, role: 'USER' });
    adminToken = jwt.sign({ sub: ownerId, role: 'ADMIN' });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    const owners = [ownerId, strangerId];
    await db.delete(applications).where(inArray(applications.userId, owners));
    await db.delete(jobPostings).where(inArray(jobPostings.userId, owners));
    await db.delete(users).where(inArray(users.id, owners));
  });

  async function seedApplication(
    options: {
      owner?: 'stranger';
      status?: ApplicationStatus;
      deleted?: boolean;
    } = {},
  ) {
    const userId = options.owner === 'stranger' ? strangerId : ownerId;
    const deletedAt = options.deleted ? new Date() : null;
    const [job] = await db
      .insert(jobPostings)
      .values({
        userId,
        companyName: 'Alpha',
        positionTitle: 'Dev',
        roleCategory: 'DEV',
        rawContent: 'Fixture only',
        deletedAt,
      })
      .returning({ id: jobPostings.id });
    const [row] = await db
      .insert(applications)
      .values({
        userId,
        jobPostingId: job.id,
        currentStatus: options.status ?? 'APPLIED',
        deletedAt,
      })
      .returning({ id: applications.id });
    return { id: row.id, userId };
  }

  async function seedSchedule(
    parent: { id: string; userId: string },
    title: string,
    scheduledAt: Date | null,
    isCompleted = false,
  ) {
    await db.insert(applicationSchedules).values({
      applicationId: parent.id,
      userId: parent.userId,
      scheduleType: 'ETC',
      title,
      scheduledAt,
      isCompleted,
    });
  }

  async function gql(
    query: string,
    variables: Record<string, unknown> = {},
    bearer: string | null = token,
  ) {
    const req = request(app.getHttpServer()).post('/graphql');
    if (bearer) req.set('Authorization', `Bearer ${bearer}`);
    const res = await req.send({ query, variables });
    return res.body;
  }

  async function titles(filter?: Record<string, unknown> | null) {
    const body = await gql(SCHEDULES, { filter });
    expect(body.errors).toBeUndefined();
    return body.data.schedules.map((item: { title: string }) => item.title);
  }

  const errorCode = (body: { errors?: { extensions: { code: string } }[] }) =>
    body.errors?.[0]?.extensions.code;

  it('lists own schedules by time, leaving undecided ones out by default', async () => {
    const mine = await seedApplication();
    const closed = await seedApplication({ status: 'REJECTED' });
    await seedSchedule(mine, 'later', new Date('2026-03-02T00:00:00Z'), true);
    await seedSchedule(closed, 'earlier', new Date('2026-03-01T00:00:00Z'));
    await seedSchedule(mine, 'undecided', null);
    await seedSchedule(
      await seedApplication({ deleted: true }),
      'deleted',
      new Date('2026-03-01T00:00:00Z'),
    );
    await seedSchedule(
      await seedApplication({ owner: 'stranger' }),
      'foreign',
      new Date('2026-03-01T00:00:00Z'),
    );

    expect(await titles()).toEqual(['earlier', 'later']);
    expect(await titles(null)).toEqual(['earlier', 'later']);
    expect(await titles({ includeUndecided: true })).toEqual([
      'earlier',
      'later',
      'undecided',
    ]);
    expect(await titles({ includeCompleted: false })).toEqual(['earlier']);
    expect(await titles({ applicationId: mine.id })).toEqual(['later']);
  });

  it('applies an inclusive range and never returns undecided ones in it', async () => {
    const mine = await seedApplication();
    await seedSchedule(mine, 'first', new Date('2026-03-01T00:00:00Z'));
    await seedSchedule(mine, 'second', new Date('2026-03-02T00:00:00Z'));
    await seedSchedule(mine, 'undecided', null);
    const from = '2026-03-02T00:00:00.000Z';
    const to = '2026-03-01T00:00:00.000Z';

    expect(await titles({ from, includeUndecided: true })).toEqual(['second']);
    expect(await titles({ to, includeUndecided: true })).toEqual(['first']);
    expect(errorCode(await gql(SCHEDULES, { filter: { from, to } }))).toBe(
      'VALIDATION_ERROR',
    );
  });

  it('reports foreign, deleted and malformed applications', async () => {
    const foreign = await seedApplication({ owner: 'stranger' });
    const gone = await seedApplication({ deleted: true });
    const code = async (applicationId: string) =>
      errorCode(await gql(SCHEDULES, { filter: { applicationId } }));

    expect(await code(foreign.id)).toBe('FORBIDDEN');
    expect(await code(gone.id)).toBe('NOT_FOUND');
    expect(await code('not-an-id')).toBe('NOT_FOUND');
  });

  it('summarizes the next three open schedules and undecided ones', async () => {
    const mine = await seedApplication();
    const closed = await seedApplication({ status: 'WITHDRAWN' });
    const today = startOfSeoulDay(new Date()).getTime();
    await seedSchedule(mine, 'yesterday', new Date(today - 1));
    await seedSchedule(mine, 'today', new Date(today));
    await seedSchedule(mine, 'done', new Date(today + DAY), true);
    await seedSchedule(closed, 'closed', new Date(today + DAY));
    await seedSchedule(mine, 'd2', new Date(today + 2 * DAY));
    await seedSchedule(mine, 'd3', new Date(today + 3 * DAY));
    await seedSchedule(mine, 'd4', new Date(today + 4 * DAY));
    await seedSchedule(mine, 'undecided', null);
    await seedSchedule(mine, 'undecided done', null, true);
    await seedSchedule(
      await seedApplication({ owner: 'stranger' }),
      'foreign',
      new Date(today + DAY),
    );

    const body = await gql(DASHBOARD);

    expect(body.errors).toBeUndefined();
    expect(body.data.dashboardSummary).toEqual({
      applicationStats: { totalCount: 2, activeCount: 1, closedCount: 1 },
      upcomingSchedules: [{ title: 'today' }, { title: 'd2' }, { title: 'd3' }],
      undecidedSchedules: [{ title: 'undecided' }],
      // 스펙이 없어도 전형 일정 요약은 그대로 나온다.
      expiringCertifications: [],
    });
  });

  it('adds only own certifications that expire within 30 days', async () => {
    const seed = (name: string, days: number | null, userId = ownerId) =>
      db.insert(schema.certifications).values({
        userId,
        name,
        expiresAt:
          days === null
            ? null
            : new Date(
                startOfSeoulDay(new Date()).getTime() +
                  9 * 60 * 60 * 1000 +
                  days * DAY,
              )
                .toISOString()
                .slice(0, 10),
      });
    await seed('d30', 30);
    await seed('d31', 31);
    await seed('today', 0);
    await seed('expired', -1);
    await seed('no expiry', null);
    await seed('foreign', 1, strangerId);

    const body = await gql(DASHBOARD);

    expect(body.errors).toBeUndefined();
    expect(body.data.dashboardSummary.expiringCertifications).toEqual([
      { name: 'today', daysUntilExpiry: 0 },
      { name: 'd30', daysUntilExpiry: 30 },
    ]);
  });

  it('rejects anonymous and admin access', async () => {
    for (const query of [SCHEDULES, DASHBOARD]) {
      expect(errorCode(await gql(query, {}, null))).toBe('UNAUTHENTICATED');
      expect(errorCode(await gql(query, {}, adminToken))).toBe('FORBIDDEN');
    }
  });

  it('exports only own dated schedules as a calendar file', async () => {
    const mine = await seedApplication();
    const other = await seedApplication({ status: 'REJECTED' });
    const at = new Date('2026-03-01T00:00:00Z');
    await seedSchedule(mine, 'mine', at);
    await seedSchedule(other, 'closed', new Date('2026-04-01T00:00:00Z'));
    await seedSchedule(mine, 'undecided', null);
    await seedSchedule(await seedApplication({ deleted: true }), 'gone', at);
    const foreign = await seedApplication({ owner: 'stranger' });
    await seedSchedule(foreign, 'foreign', at);

    const all = await download();

    expect(all.status).toBe(200);
    expect(all.headers['content-type']).toBe('text/calendar; charset=utf-8');
    expect(all.headers['content-disposition']).toBe(
      'attachment; filename="zest-schedules.ics"',
    );
    expect(summaries(all.text)).toEqual(['mine', 'closed']);
    expect(
      summaries((await download({ applicationId: mine.id })).text),
    ).toEqual(['mine']);
    expect(
      summaries((await download({ from: '2026-03-15T00:00:00Z' })).text),
    ).toEqual(['closed']);

    const scheduleId = await idOf('mine');
    expect(summaries((await download({ scheduleId })).text)).toEqual(['mine']);
  });

  it('answers export failures with a status and an error code', async () => {
    const mine = await seedApplication();
    await seedSchedule(mine, 'undecided', null);
    const foreign = await seedApplication({ owner: 'stranger' });
    await seedSchedule(foreign, 'foreign', new Date('2026-03-01T00:00:00Z'));
    const deleted = await seedApplication({ deleted: true });

    for (const [query, bearer, status, code] of [
      [{}, null, 401, 'UNAUTHENTICATED'],
      [{}, adminToken, 403, 'FORBIDDEN'],
      [{ scheduleId: await idOf('foreign') }, token, 403, 'FORBIDDEN'],
      [{ scheduleId: await idOf('undecided') }, token, 404, 'NOT_FOUND'],
      [{ scheduleId: randomUUID() }, token, 404, 'NOT_FOUND'],
      [{ scheduleId: 'nope' }, token, 404, 'NOT_FOUND'],
      [{ applicationId: deleted.id }, token, 404, 'NOT_FOUND'],
      [{ from: 'yesterday' }, token, 400, 'VALIDATION_ERROR'],
      [
        { from: '2026-04-01T00:00:00Z', to: '2026-03-01T00:00:00Z' },
        token,
        400,
        'VALIDATION_ERROR',
      ],
    ] as const) {
      const res = await download(query, bearer);
      expect([res.status, res.body.code]).toEqual([status, code]);
    }
  });

  function download(
    query: Record<string, string> = {},
    bearer: string | null = token,
  ) {
    const req = request(app.getHttpServer())
      .get('/api/schedules/export.ics')
      .query(query);
    if (bearer) req.set('Authorization', `Bearer ${bearer}`);
    return req;
  }

  const summaries = (ics: string) =>
    [...ics.matchAll(/^SUMMARY:\[Alpha\] (.+)\r$/gm)].map((match) => match[1]);

  async function idOf(title: string) {
    const rows = await db
      .select()
      .from(applicationSchedules)
      .where(inArray(applicationSchedules.userId, [ownerId, strangerId]));
    const found = rows.find((row) => row.title === title);
    if (!found) throw new Error(`no schedule: ${title}`);
    return found.id;
  }
});
