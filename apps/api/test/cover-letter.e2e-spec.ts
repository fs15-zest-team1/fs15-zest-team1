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

const LIST = `query ($id: ID!) {
  coverLetters(applicationId: $id) { id questionText questionOrder }
}`;
const ONE = `query ($id: ID!) { coverLetter(id: $id) { id } }`;
const CREATE = `mutation ($id: ID!, $input: CreateCoverLetterInput!) {
  createCoverLetter(applicationId: $id, input: $input) {
    id questionOrder charLimit includeSpaces content isAiDraft
  }
}`;
const UPDATE = `mutation ($id: ID!, $input: UpdateCoverLetterInput!) {
  updateCoverLetter(id: $id, input: $input) {
    questionText questionOrder charLimit content
    charCountWithSpaces charCountWithoutSpaces
  }
}`;
const DELETE = `mutation ($id: ID!) { deleteCoverLetter(id: $id) }`;

// Opt in with an isolated loopback PostgreSQL database named zst57_test[_...].
describe.skipIf(!connectionString)('Cover letter GraphQL API', () => {
  const { applications, jobPostings, users } = schema;
  let app: INestApplication;
  let pool: Pool;
  let db: Db;
  let ownerId: string;
  let strangerId: string;
  let token: string;
  let strangerToken: string;
  let applicationId: string;

  beforeAll(async () => {
    if (!connectionString) throw new Error('TEST_DATABASE_URL is required');
    // Stubbed before the dynamic import so that .env never selects another DB.
    vi.stubEnv('DATABASE_URL', connectionString);
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('WEB_URL', 'http://127.0.0.1:3000');
    vi.stubEnv('JWT_ACCESS_SECRET', 'zst37-api-test-only-secret-value-000');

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
    const jwt = app.get(JwtService, { strict: false });
    token = jwt.sign({ sub: ownerId, role: 'USER' });
    strangerToken = jwt.sign({ sub: strangerId, role: 'USER' });

    const [job] = await db
      .insert(jobPostings)
      .values({
        userId: ownerId,
        companyName: 'Alpha',
        positionTitle: 'Dev',
        roleCategory: 'DEV',
        rawContent: 'Fixture only',
      })
      .returning({ id: jobPostings.id });
    const [row] = await db
      .insert(applications)
      .values({ userId: ownerId, jobPostingId: job.id })
      .returning({ id: applications.id });
    applicationId = row.id;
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
    bearer = token,
  ) {
    const res = await request(app.getHttpServer())
      .post('/graphql')
      .set('Authorization', `Bearer ${bearer}`)
      .send({ query, variables });
    return res.body;
  }

  async function create(questionText: string, input = {}): Promise<string> {
    const body = await gql(CREATE, {
      id: applicationId,
      input: { questionText, ...input },
    });
    expect(body.errors).toBeUndefined();
    return body.data.createCoverLetter.id;
  }

  async function list() {
    const body = await gql(LIST, { id: applicationId });
    return body.data.coverLetters.map(
      (item: { questionText: string; questionOrder: number }) =>
        `${item.questionOrder}:${item.questionText}`,
    );
  }

  const errorOf = (body: {
    errors?: {
      extensions: { code: string; fieldErrors?: Record<string, string> };
    }[];
  }) => body.errors?.[0]?.extensions;

  it('creates questions with defaults, appended or at a given order', async () => {
    const body = await gql(CREATE, {
      id: applicationId,
      input: { questionText: ' A ' },
    });
    expect(body.data.createCoverLetter).toMatchObject({
      questionOrder: 1,
      charLimit: 700,
      includeSpaces: true,
      content: '',
      isAiDraft: false,
    });

    await create('B');
    await create('C', { questionOrder: 1 });

    expect(await list()).toEqual(['1:C', '2:A', '3:B']);
  });

  it('saves content over the limit and counts characters', async () => {
    const id = await create('A', { charLimit: 3 });

    const body = await gql(UPDATE, {
      id,
      input: { content: '가 나\n다😀' },
    });

    expect(body.data.updateCoverLetter).toEqual({
      questionText: 'A',
      questionOrder: 1,
      charLimit: 3,
      content: '가 나\n다😀',
      charCountWithSpaces: 6,
      charCountWithoutSpaces: 4,
    });
  });

  it('moves a question and closes the gap after a delete', async () => {
    const a = await create('A');
    const b = await create('B');
    await create('C');

    await gql(UPDATE, { id: a, input: { questionOrder: 3 } });
    expect(await list()).toEqual(['1:B', '2:C', '3:A']);

    await gql(UPDATE, { id: a, input: { questionOrder: 1 } });
    expect(await list()).toEqual(['1:A', '2:B', '3:C']);

    await gql(UPDATE, { id: a, input: { questionOrder: 99 } });
    expect(await list()).toEqual(['1:B', '2:C', '3:A']);

    const body = await gql(DELETE, { id: b });
    expect(body.data.deleteCoverLetter).toBe(true);
    expect(await list()).toEqual(['1:C', '2:A']);
  });

  it('gives concurrent creates distinct orders', async () => {
    await Promise.all(['A', 'B', 'C', 'D'].map((text) => create(text)));

    const orders = (await list()).map((item: string) => item.split(':')[0]);
    expect(orders).toEqual(['1', '2', '3', '4']);
  });

  it.each([
    [{ questionText: '  ' }, 'questionText'],
    [{ questionText: null }, 'questionText'],
    [{ questionOrder: 0 }, 'questionOrder'],
    [{ charLimit: 0 }, 'charLimit'],
    [{ content: 'a\u0000' }, 'content'],
  ])('rejects invalid input %j', async (input, field) => {
    const id = await create('A');

    const error = errorOf(await gql(UPDATE, { id, input }));

    expect(error?.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(error?.fieldErrors ?? {})).toEqual([field]);
  });

  it('keeps a closed application readable but not writable', async () => {
    const id = await create('A');
    await db
      .update(applications)
      .set({ currentStatus: 'REJECTED' })
      .where(eq(applications.id, applicationId));

    expect(await list()).toEqual(['1:A']);
    const writes = [
      await gql(CREATE, { id: applicationId, input: { questionText: 'B' } }),
      await gql(UPDATE, { id, input: { content: 'x' } }),
      await gql(DELETE, { id }),
    ];
    expect(writes.map((body) => errorOf(body)?.code)).toEqual(
      Array(3).fill('APPLICATION_CLOSED'),
    );
  });

  it('hides questions from strangers and of deleted applications', async () => {
    const id = await create('A');
    const requests: [string, Record<string, unknown>][] = [
      [LIST, { id: applicationId }],
      [ONE, { id }],
      [CREATE, { id: applicationId, input: { questionText: 'B' } }],
      [UPDATE, { id, input: { content: 'x' } }],
      [DELETE, { id }],
    ];
    const codes = async (bearer: string) => {
      const result = [];
      for (const [query, variables] of requests) {
        result.push(errorOf(await gql(query, variables, bearer))?.code);
      }
      return result;
    };

    expect(await codes(strangerToken)).toEqual(Array(5).fill('FORBIDDEN'));
    await db
      .update(applications)
      .set({ deletedAt: new Date() })
      .where(eq(applications.id, applicationId));
    expect(await codes(token)).toEqual(Array(5).fill('NOT_FOUND'));
    expect(errorOf(await gql(ONE, { id: 'not-an-id' }))?.code).toBe(
      'NOT_FOUND',
    );
  });
});
