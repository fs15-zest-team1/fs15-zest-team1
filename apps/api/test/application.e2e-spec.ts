import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { eq, inArray } from 'drizzle-orm';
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

const FIELDS = `
  id currentStatus isClosed appliedAt closedAt notes createdAt updatedAt
  statusHistories { id applicationId fromStatus toStatus memo changedAt }
`;
const DETAIL = `query ($id: ID!) { application(id: $id) { ${FIELDS} } }`;
const TRANSITION = `
  mutation ($id: ID!, $toStatus: ApplicationStatus!, $memo: String) {
    transitionApplicationStatus(id: $id, toStatus: $toStatus, memo: $memo) { ${FIELDS} }
  }
`;
const NOTES = `
  mutation ($id: ID!, $notes: String) {
    updateApplicationNotes(id: $id, notes: $notes) { ${FIELDS} }
  }
`;

// Opt in with an isolated loopback PostgreSQL database named zst57_test[_...].
describe.skipIf(!connectionString)('Application GraphQL API', () => {
  const {
    applications,
    applicationSchedules,
    applicationStatusHistories,
    jobPostings,
    users,
  } = schema;
  let app: INestApplication;
  let pool: Pool;
  let db: Db;
  let ownerId: string;
  let strangerId: string;
  let applicationId: string;
  let token: string;
  let strangerToken: string;
  let adminToken: string;

  beforeAll(async () => {
    if (!connectionString) throw new Error('TEST_DATABASE_URL is required');
    // Stubbed before the dynamic import so that .env never selects another DB.
    vi.stubEnv('DATABASE_URL', connectionString);
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('WEB_URL', 'http://127.0.0.1:3000');
    vi.stubEnv('JWT_ACCESS_SECRET', 'zst58-api-test-only-secret-value-000');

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
    ownerId = randomUUID();
    strangerId = randomUUID();
    await db.insert(users).values(
      [ownerId, strangerId].map((id) => ({
        id,
        email: `${id}@example.invalid`,
        nickname: 'Fixture',
      })),
    );
    const [job] = await db
      .insert(jobPostings)
      .values({
        userId: ownerId,
        companyName: 'Fixture company',
        positionTitle: 'Fixture position',
        rawContent: 'Fixture only',
      })
      .returning({ id: jobPostings.id });
    const [row] = await db
      .insert(applications)
      .values({ userId: ownerId, jobPostingId: job.id, notes: 'original' })
      .returning({ id: applications.id });
    applicationId = row.id;
    await db.insert(applicationStatusHistories).values({
      applicationId,
      sequenceNo: 1,
      toStatus: 'INTERESTED',
    });

    const jwt = app.get(JwtService, { strict: false });
    token = jwt.sign({ sub: ownerId, role: 'USER' });
    strangerToken = jwt.sign({ sub: strangerId, role: 'USER' });
    adminToken = jwt.sign({ sub: ownerId, role: 'ADMIN' });
  });

  afterEach(async () => {
    const owners = [ownerId, strangerId];
    await db.delete(applications).where(inArray(applications.userId, owners));
    await db.delete(jobPostings).where(inArray(jobPostings.userId, owners));
    await db.delete(users).where(inArray(users.id, owners));
  });

  async function gql(
    query: string,
    variables: Record<string, unknown>,
    bearer: string | null = token,
  ) {
    const req = request(app.getHttpServer()).post('/graphql');
    if (bearer) req.set('Authorization', `Bearer ${bearer}`);
    const res = await req.send({ query, variables });
    return res.body;
  }

  const transition = (toStatus: string, memo?: string) =>
    gql(TRANSITION, { id: applicationId, toStatus, memo });

  const errorCode = (body: { errors?: { extensions: { code: string } }[] }) =>
    body.errors?.[0]?.extensions.code;

  it('returns the application with its history', async () => {
    const body = await gql(DETAIL, { id: applicationId });

    expect(body.errors).toBeUndefined();
    expect(body.data.application).toMatchObject({
      id: applicationId,
      currentStatus: 'INTERESTED',
      isClosed: false,
      appliedAt: null,
      closedAt: null,
      notes: 'original',
      statusHistories: [
        { applicationId, fromStatus: null, toStatus: 'INTERESTED' },
      ],
    });
  });

  it('transitions forward and returns the newest history first', async () => {
    const body = await transition('APPLIED', 'sent');

    const result = body.data.transitionApplicationStatus;
    expect(result).toMatchObject({ currentStatus: 'APPLIED', isClosed: false });
    expect(result.appliedAt).not.toBeNull();
    expect(result.statusHistories).toMatchObject([
      { fromStatus: 'INTERESTED', toStatus: 'APPLIED', memo: 'sent' },
      { fromStatus: null, toStatus: 'INTERESTED' },
    ]);
  });

  it('closes and corrects back to the previous status only', async () => {
    await transition('APPLIED');
    const closed = await transition('REJECTED');
    expect(closed.data.transitionApplicationStatus).toMatchObject({
      currentStatus: 'REJECTED',
      isClosed: true,
    });

    for (const wrong of ['INTERESTED', 'INTERVIEW', 'ACCEPTED', 'REJECTED']) {
      expect(errorCode(await transition(wrong))).toBe(
        'INVALID_STATE_TRANSITION',
      );
    }

    const corrected = await transition('APPLIED');
    expect(corrected.data.transitionApplicationStatus).toMatchObject({
      currentStatus: 'APPLIED',
      isClosed: false,
      closedAt: null,
    });
    expect(
      corrected.data.transitionApplicationStatus.statusHistories,
    ).toHaveLength(4);
  });

  it('rejects a backward transition', async () => {
    await transition('APPLIED');

    expect(errorCode(await transition('INTERESTED'))).toBe(
      'INVALID_STATE_TRANSITION',
    );
  });

  it('updates notes and clears them only with an explicit null', async () => {
    const updated = await gql(NOTES, { id: applicationId, notes: 'changed' });
    expect(updated.data.updateApplicationNotes.notes).toBe('changed');

    const omitted = await gql(NOTES, { id: applicationId });
    expect(errorCode(omitted)).toBe('VALIDATION_ERROR');
    const kept = await gql(DETAIL, { id: applicationId });
    expect(kept.data.application.notes).toBe('changed');

    const cleared = await gql(NOTES, { id: applicationId, notes: null });
    expect(cleared.data.updateApplicationNotes.notes).toBeNull();
  });

  it('blocks a notes update on a closed application', async () => {
    await transition('WITHDRAWN');

    const body = await gql(NOTES, { id: applicationId, notes: 'late' });

    expect(errorCode(body)).toBe('APPLICATION_CLOSED');
  });

  const operations = [
    { name: 'application', query: DETAIL, extra: {} },
    {
      name: 'transitionApplicationStatus',
      query: TRANSITION,
      extra: { toStatus: 'APPLIED' },
    },
    { name: 'updateApplicationNotes', query: NOTES, extra: { notes: 'x' } },
  ];

  describe.each(operations)('$name access', ({ query, extra }) => {
    const call = (id: string, bearer: string | null) =>
      gql(query, { id, ...extra }, bearer);

    it('requires a USER who owns the application', async () => {
      expect(errorCode(await call(applicationId, null))).toBe(
        'UNAUTHENTICATED',
      );
      expect(errorCode(await call(applicationId, adminToken))).toBe(
        'FORBIDDEN',
      );
      expect(errorCode(await call(applicationId, strangerToken))).toBe(
        'FORBIDDEN',
      );
    });

    it('hides missing, malformed and deleted applications', async () => {
      expect(errorCode(await call(randomUUID(), token))).toBe('NOT_FOUND');
      expect(errorCode(await call('not-a-uuid', token))).toBe('NOT_FOUND');
      await db
        .update(applications)
        .set({ deletedAt: new Date() })
        .where(eq(applications.id, applicationId));
      expect(errorCode(await call(applicationId, token))).toBe('NOT_FOUND');
    });
  });

  describe('manual schedules', () => {
    const SCHEDULE = `
      id applicationId companyName positionTitle scheduleType title scheduledAt
      endsAt dDay locationOrLink memo isAutoGenerated isCompleted
    `;
    const CREATE = `
      mutation ($id: ID!, $input: CreateScheduleInput!) {
        createSchedule(applicationId: $id, input: $input) { ${SCHEDULE} }
      }
    `;
    const UPDATE = `
      mutation ($id: ID!, $input: UpdateScheduleInput!) {
        updateSchedule(id: $id, input: $input) { ${SCHEDULE} }
      }
    `;
    const DELETE = `mutation ($id: ID!) { deleteSchedule(id: $id) }`;
    const LIST = `
      query ($id: ID!) { application(id: $id) { schedules { ${SCHEDULE} } } }
    `;
    const START = '2030-01-10T01:00:00.000Z';
    const END = '2030-01-10T02:00:00.000Z';
    const BASE = { scheduleType: 'CODING_TEST', title: 'Coding test' };

    const create = (input: Record<string, unknown> = {}) =>
      gql(CREATE, { id: applicationId, input: { ...BASE, ...input } });
    const createId = async (input: Record<string, unknown> = {}) =>
      (await create(input)).data.createSchedule.id as string;
    const update = (id: string, input: Record<string, unknown>) =>
      gql(UPDATE, { id, input });
    const list = async () =>
      (await gql(LIST, { id: applicationId })).data.application.schedules;
    const fieldErrors = (body: {
      errors?: { extensions: { fieldErrors?: Record<string, string> } }[];
    }) => Object.keys(body.errors?.[0]?.extensions.fieldErrors ?? {});

    async function insertAutoSchedule(): Promise<string> {
      const [row] = await db
        .insert(applicationSchedules)
        .values({
          applicationId,
          userId: ownerId,
          scheduleType: 'DOC_DEADLINE',
          title: 'Deadline',
          scheduledAt: new Date(START),
          isAutoGenerated: true,
        })
        .returning({ id: applicationSchedules.id });
      return row.id;
    }

    it('creates a manual schedule with job columns and a D-day', async () => {
      const body = await create({
        title: '  Coding test  ',
        scheduledAt: START,
        endsAt: START,
        memo: 'bring laptop',
      });

      expect(body.errors).toBeUndefined();
      expect(body.data.createSchedule).toMatchObject({
        applicationId,
        companyName: 'Fixture company',
        positionTitle: 'Fixture position',
        title: 'Coding test',
        scheduledAt: START,
        endsAt: START,
        locationOrLink: null,
        memo: 'bring laptop',
        isAutoGenerated: false,
        isCompleted: false,
      });
      expect(body.data.createSchedule.dDay).toBeGreaterThan(0);
    });

    it('lists dated schedules first and undecided ones without a D-day', async () => {
      await create({ title: 'undecided' });
      await create({ title: 'later', scheduledAt: END });
      await create({ title: 'sooner', scheduledAt: START });

      const schedules = await list();

      expect(schedules.map((row: { title: string }) => row.title)).toEqual([
        'sooner',
        'later',
        'undecided',
      ]);
      expect(schedules[2]).toMatchObject({ scheduledAt: null, dDay: null });
    });

    it.each([
      { name: 'end without start', input: { endsAt: END }, field: 'endsAt' },
      {
        name: 'reversed period',
        input: { scheduledAt: END, endsAt: START },
        field: 'endsAt',
      },
      { name: 'blank title', input: { title: '   ' }, field: 'title' },
      { name: 'long title', input: { title: 'a'.repeat(151) }, field: 'title' },
      {
        name: 'long location',
        input: { locationOrLink: 'a'.repeat(501) },
        field: 'locationOrLink',
      },
      { name: 'NUL in memo', input: { memo: 'a\u0000' }, field: 'memo' },
      {
        name: 'year out of range',
        input: { scheduledAt: '+020000-01-01T00:00:00Z' },
        field: 'scheduledAt',
      },
    ])('rejects $name without storing it', async ({ input, field }) => {
      const body = await create(input);

      expect(errorCode(body)).toBe('VALIDATION_ERROR');
      expect(fieldErrors(body)).toEqual([field]);
      expect(await list()).toEqual([]);
    });

    it('validates the merged dates and keeps omitted fields', async () => {
      const id = await createId({
        scheduledAt: START,
        endsAt: END,
        memo: 'keep',
      });

      expect(
        errorCode(await update(id, { scheduledAt: '2030-01-11T00:00:00Z' })),
      ).toBe('VALIDATION_ERROR');
      expect(errorCode(await update(id, { scheduledAt: null }))).toBe(
        'VALIDATION_ERROR',
      );
      expect(await list()).toMatchObject([
        { scheduledAt: START, endsAt: END, memo: 'keep' },
      ]);

      const done = await update(id, { isCompleted: true });
      expect(done.data.updateSchedule).toMatchObject({
        title: 'Coding test',
        scheduledAt: START,
        endsAt: END,
        memo: 'keep',
        isCompleted: true,
      });

      const cleared = await update(id, {
        scheduledAt: null,
        endsAt: null,
        memo: null,
      });
      expect(cleared.data.updateSchedule).toMatchObject({
        scheduledAt: null,
        endsAt: null,
        memo: null,
        isCompleted: true,
      });
      expect((await update(id, {})).data.updateSchedule.isCompleted).toBe(true);
    });

    it.each(['scheduleType', 'title', 'isCompleted'])(
      'rejects an explicit null %s',
      async (field) => {
        const id = await createId();

        const body = await update(id, { [field]: null });

        expect(errorCode(body)).toBe('VALIDATION_ERROR');
        expect(fieldErrors(body)).toEqual([field]);
      },
    );

    it('deletes a manual schedule', async () => {
      const id = await createId();

      expect((await gql(DELETE, { id })).data.deleteSchedule).toBe(true);
      expect(await list()).toEqual([]);
      expect(errorCode(await gql(DELETE, { id }))).toBe('NOT_FOUND');
    });

    it('rejects every direct change to an automatic schedule', async () => {
      const id = await insertAutoSchedule();

      for (const input of [{ scheduledAt: END }, { isCompleted: true }, {}]) {
        expect(errorCode(await update(id, input))).toBe('VALIDATION_ERROR');
      }
      expect(errorCode(await gql(DELETE, { id }))).toBe('VALIDATION_ERROR');
      expect(await list()).toMatchObject([
        { scheduledAt: START, isCompleted: false, isAutoGenerated: true },
      ]);
    });

    it('locks changes on a closed application but keeps it readable', async () => {
      const id = await createId();
      await transition('WITHDRAWN');

      expect(errorCode(await create())).toBe('APPLICATION_CLOSED');
      expect(errorCode(await update(id, { isCompleted: true }))).toBe(
        'APPLICATION_CLOSED',
      );
      expect(errorCode(await gql(DELETE, { id }))).toBe('APPLICATION_CLOSED');
      expect(await list()).toHaveLength(1);
    });

    it('requires the owner and hides deleted or unknown resources', async () => {
      const id = await createId();
      const calls = (bearer: string | null) => [
        gql(CREATE, { id: applicationId, input: BASE }, bearer),
        gql(UPDATE, { id, input: { title: 'x' } }, bearer),
        gql(DELETE, { id }, bearer),
      ];
      for (const [bearer, code] of [
        [null, 'UNAUTHENTICATED'],
        [adminToken, 'FORBIDDEN'],
        [strangerToken, 'FORBIDDEN'],
      ] as const) {
        for (const body of await Promise.all(calls(bearer))) {
          expect(errorCode(body)).toBe(code);
        }
      }
      for (const missing of [randomUUID(), 'not-a-uuid']) {
        expect(errorCode(await update(missing, {}))).toBe('NOT_FOUND');
        expect(errorCode(await gql(CREATE, { id: missing, input: BASE }))).toBe(
          'NOT_FOUND',
        );
      }

      await db
        .update(applications)
        .set({ deletedAt: new Date() })
        .where(eq(applications.id, applicationId));

      for (const bearer of [token, strangerToken]) {
        for (const body of await Promise.all(calls(bearer))) {
          expect(errorCode(body)).toBe('NOT_FOUND');
        }
      }
    });

    it('rechecks the closed state after waiting for the application lock', async () => {
      const holder = await pool.connect();
      try {
        await holder.query('BEGIN');
        await holder.query(
          'SELECT id FROM applications WHERE id=$1 FOR UPDATE',
          [applicationId],
        );
        const pending = create();
        await vi.waitFor(async () => {
          const waiting = await pool.query(
            'SELECT 1 FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))',
            [(holder as unknown as { processID: number }).processID],
          );
          expect(waiting.rowCount).toBeGreaterThan(0);
        });
        await holder.query(
          "UPDATE applications SET current_status='WITHDRAWN', closed_at=now() WHERE id=$1",
          [applicationId],
        );
        await holder.query('COMMIT');
        expect(errorCode(await pending)).toBe('APPLICATION_CLOSED');
        expect(await list()).toEqual([]);
      } finally {
        await holder.query('ROLLBACK');
        holder.release();
      }
    }, 15000);
  });
});
