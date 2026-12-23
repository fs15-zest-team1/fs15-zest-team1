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
  const { applications, applicationStatusHistories, jobPostings, users } =
    schema;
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
});
