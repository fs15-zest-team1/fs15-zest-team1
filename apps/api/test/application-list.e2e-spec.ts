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
import type { ApplicationStatus } from '../src/application/application-status.js';
import type { ApplicationRepository } from '../src/application/application.repository.js';
import type { JobRoleCategory } from '../src/common/job-role-category.js';
import type { JobPostingRepository } from '../src/job-posting/job-posting.repository.js';
import type { Db } from '../src/db/db.module.js';
import * as schema from '../src/db/schema/index.js';
import { testEnv } from './test-env.js';

const connectionString = testEnv.TEST_DATABASE_URL;

const LIST = `
  query ($filter: ApplicationFilterInput) {
    applications(filter: $filter) {
      id currentStatus
      statusHistories { applicationId toStatus }
      schedules { id }
      jobPosting { companyName positionTitle }
    }
  }
`;
const STATS = `
  query {
    applicationStats {
      totalCount activeCount closedCount byStatus { status count }
    }
  }
`;

type Fixture = {
  company: string;
  position: string;
  status?: ApplicationStatus;
  category?: JobRoleCategory;
  deleted?: boolean;
  owner?: 'stranger';
};

// Opt in with an isolated loopback PostgreSQL database named zst57_test[_...].
describe.skipIf(!connectionString)('Application list and stats API', () => {
  const { applications, applicationStatusHistories, jobPostings, users } =
    schema;
  let app: INestApplication;
  let repository: ApplicationRepository;
  let jobPostingRepository: JobPostingRepository;
  let pool: Pool;
  let db: Db;
  let ownerId: string;
  let strangerId: string;
  let token: string;
  let adminToken: string;
  let clock: number;

  beforeAll(async () => {
    if (!connectionString) throw new Error('TEST_DATABASE_URL is required');
    // Stubbed before the dynamic import so that .env never selects another DB.
    vi.stubEnv('DATABASE_URL', connectionString);
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('WEB_URL', 'http://127.0.0.1:3000');
    vi.stubEnv('JWT_ACCESS_SECRET', 'zst60-api-test-only-secret-value-000');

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
    // Imported after the env stubs, for the same reason as AppModule.
    const { ApplicationRepository } =
      await import('../src/application/application.repository.js');
    repository = app.get(ApplicationRepository, { strict: false });
    const { JobPostingRepository } =
      await import('../src/job-posting/job-posting.repository.js');
    jobPostingRepository = app.get(JobPostingRepository, { strict: false });
  }, 30000);

  afterAll(async () => {
    await app?.close();
    await pool?.end();
    vi.unstubAllEnvs();
  });

  beforeEach(async () => {
    ownerId = randomUUID();
    strangerId = randomUUID();
    clock = Date.UTC(2026, 0, 1);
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

  // Each call creates a newer application than the previous one.
  async function seed(fixture: Fixture) {
    const userId = fixture.owner === 'stranger' ? strangerId : ownerId;
    const deletedAt = fixture.deleted ? new Date() : null;
    const status = fixture.status ?? 'INTERESTED';
    const [job] = await db
      .insert(jobPostings)
      .values({
        userId,
        companyName: fixture.company,
        positionTitle: fixture.position,
        roleCategory: fixture.category ?? 'DEV',
        rawContent: 'Fixture only',
        deletedAt,
      })
      .returning({ id: jobPostings.id });
    clock += 1000;
    const [row] = await db
      .insert(applications)
      .values({
        userId,
        jobPostingId: job.id,
        currentStatus: status,
        createdAt: new Date(clock),
        deletedAt,
      })
      .returning({ id: applications.id });
    await db
      .insert(applicationStatusHistories)
      .values({ applicationId: row.id, sequenceNo: 1, toStatus: status });
    return row.id;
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

  async function listIds(filter?: Record<string, unknown> | null) {
    const body = await gql(LIST, { filter });
    expect(body.errors).toBeUndefined();
    return body.data.applications.map((item: { id: string }) => item.id);
  }

  const errorCode = (body: { errors?: { extensions: { code: string } }[] }) =>
    body.errors?.[0]?.extensions.code;

  it('lists only own undeleted applications, newest first', async () => {
    const first = await seed({ company: 'Alpha', position: 'Backend' });
    await seed({ company: 'Gone', position: 'Backend', deleted: true });
    await seed({ company: 'Other', position: 'Backend', owner: 'stranger' });
    const second = await seed({
      company: 'Beta',
      position: 'Frontend',
      status: 'REJECTED',
    });

    expect(await listIds()).toEqual([second, first]);
    expect(await listIds(null)).toEqual([second, first]);
  });

  it('searches company and position and combines filters', async () => {
    const alpha = await seed({ company: 'Alpha Labs', position: 'Backend' });
    const beta = await seed({
      company: 'Beta',
      position: 'Product Manager',
      category: 'PM',
      status: 'APPLIED',
    });
    await seed({
      company: 'Alpha Labs',
      position: 'Backend',
      owner: 'stranger',
    });
    await seed({ company: 'Alpha Gone', position: 'PM', deleted: true });

    expect(await listIds({ query: ' alpha ' })).toEqual([alpha]);
    expect(await listIds({ query: 'manager' })).toEqual([beta]);
    expect(await listIds({ query: '   ' })).toEqual([beta, alpha]);
    expect(await listIds({ query: 'nothing' })).toEqual([]);
    expect(await listIds({ status: 'APPLIED' })).toEqual([beta]);
    expect(await listIds({ roleCategory: 'PM' })).toEqual([beta]);
    expect(await listIds({ query: 'alpha', roleCategory: 'PM' })).toEqual([]);
    expect(
      await listIds({ status: null, roleCategory: null, query: null }),
    ).toEqual([beta, alpha]);
  });

  it('treats wildcard characters in the search text literally', async () => {
    const percent = await seed({ company: '100% Co', position: 'Dev' });
    const underscore = await seed({ company: 'a_b', position: 'Dev' });
    const backslash = await seed({ company: 'c\\d', position: 'Dev' });
    await seed({ company: 'axb', position: 'Dev' });

    expect(await listIds({ query: '%' })).toEqual([percent]);
    expect(await listIds({ query: 'a_b' })).toEqual([underscore]);
    expect(await listIds({ query: '\\' })).toEqual([backslash]);
  });

  it('counts all seven statuses, consistent with the list', async () => {
    const statuses: ApplicationStatus[] = [
      'INTERESTED',
      'INTERESTED',
      'APPLIED',
      'INTERVIEW',
      'REJECTED',
      'WITHDRAWN',
    ];
    for (const status of statuses) {
      await seed({ company: 'Alpha', position: 'Dev', status });
    }
    await seed({ company: 'Gone', position: 'Dev', deleted: true });
    await seed({ company: 'Other', position: 'Dev', owner: 'stranger' });

    const body = await gql(STATS);

    expect(body.errors).toBeUndefined();
    expect(body.data.applicationStats).toEqual({
      totalCount: 6,
      activeCount: 4,
      closedCount: 2,
      byStatus: [
        { status: 'INTERESTED', count: 2 },
        { status: 'APPLIED', count: 1 },
        { status: 'DOC_PASSED', count: 0 },
        { status: 'INTERVIEW', count: 1 },
        { status: 'ACCEPTED', count: 0 },
        { status: 'REJECTED', count: 1 },
        { status: 'WITHDRAWN', count: 1 },
      ],
    });
    for (const { status, count } of body.data.applicationStats.byStatus) {
      expect(await listIds({ status })).toHaveLength(count);
    }
  });

  it('returns an empty list and zero counts without applications', async () => {
    expect(await listIds()).toEqual([]);
    const body = await gql(STATS);
    expect(body.data.applicationStats).toMatchObject({
      totalCount: 0,
      activeCount: 0,
      closedCount: 0,
    });
    expect(body.data.applicationStats.byStatus).toHaveLength(7);
  });

  it('loads histories for the whole list in one batch', async () => {
    const first = await seed({ company: 'Alpha', position: 'Dev' });
    const second = await seed({ company: 'Beta', position: 'Dev' });
    await db.insert(applicationStatusHistories).values({
      applicationId: first,
      sequenceNo: 2,
      fromStatus: 'INTERESTED',
      toStatus: 'APPLIED',
    });
    await db
      .update(applications)
      .set({ currentStatus: 'APPLIED' })
      .where(eq(applications.id, first));
    const batch = vi.spyOn(repository, 'findStatusHistoriesByApplicationIds');

    const body = await gql(LIST);

    expect(body.errors).toBeUndefined();
    expect(body.data.applications).toMatchObject([
      {
        id: second,
        statusHistories: [{ applicationId: second, toStatus: 'INTERESTED' }],
      },
      {
        id: first,
        statusHistories: [
          { applicationId: first, toStatus: 'APPLIED' },
          { applicationId: first, toStatus: 'INTERESTED' },
        ],
      },
    ]);
    expect(batch).toHaveBeenCalledTimes(1);
  });

  it('reads the job postings together with the list', async () => {
    await seed({ company: 'Alpha', position: 'Backend' });
    await seed({ company: 'Beta', position: 'Frontend', status: 'REJECTED' });
    const batch = vi.spyOn(jobPostingRepository, 'findOwnedByIds');

    const body = await gql(LIST);

    expect(body.errors).toBeUndefined();
    expect(body.data.applications).toMatchObject([
      { jobPosting: { companyName: 'Beta', positionTitle: 'Frontend' } },
      { jobPosting: { companyName: 'Alpha', positionTitle: 'Backend' } },
    ]);
    expect(batch).not.toHaveBeenCalled();
  });

  it('still returns the list when a linked delete commits while it resolves', async () => {
    const kept = await seed({ company: 'Alpha', position: 'Backend' });
    const removed = await seed({ company: 'Beta', position: 'Frontend' });
    const find = repository.findOwnedUndeleted.bind(repository);
    vi.spyOn(repository, 'findOwnedUndeleted').mockImplementationOnce(
      async (userId, filter) => {
        const rows = await find(userId, filter);
        await db.transaction(async (tx) => {
          const [row] = await tx
            .update(applications)
            .set({ deletedAt: new Date() })
            .where(eq(applications.id, removed))
            .returning({ jobPostingId: applications.jobPostingId });
          await tx
            .update(jobPostings)
            .set({ deletedAt: new Date() })
            .where(eq(jobPostings.id, row.jobPostingId));
        });
        return rows;
      },
    );

    const body = await gql(LIST);

    expect(body.errors).toBeUndefined();
    expect(body.data.applications).toMatchObject([
      { id: removed, jobPosting: { companyName: 'Beta' } },
      { id: kept, jobPosting: { companyName: 'Alpha' } },
    ]);
    expect(await listIds()).toEqual([kept]);
  });

  it('leaves out an application whose job posting is deleted', async () => {
    const kept = await seed({ company: 'Alpha', position: 'Backend' });
    const orphan = await seed({ company: 'Beta', position: 'Frontend' });
    const [row] = await db
      .select({ jobPostingId: applications.jobPostingId })
      .from(applications)
      .where(eq(applications.id, orphan));
    await db
      .update(jobPostings)
      .set({ deletedAt: new Date() })
      .where(eq(jobPostings.id, row.jobPostingId));

    expect(await listIds()).toEqual([kept]);
    expect((await gql(STATS)).data.applicationStats.totalCount).toBe(1);
  });

  it('rejects anonymous and admin access', async () => {
    for (const query of [LIST, STATS]) {
      expect(errorCode(await gql(query, {}, null))).toBe('UNAUTHENTICATED');
      expect(errorCode(await gql(query, {}, adminToken))).toBe('FORBIDDEN');
    }
  });
});
