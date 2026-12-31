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
import type { Db } from '@/db/db.module.js';
import * as schema from '@/db/schema/index.js';
import { certificationExpiry } from '@/certification/certification-expiry.js';
import { testEnv } from './test-env.js';

const connectionString = testEnv.TEST_DATABASE_URL;

const CERTIFICATION_FIELDS = `
  id name issuer scoreOrGrade acquiredAt expiresAt
  daysUntilExpiry isExpiringSoon
`;

function kstDateOffset(days: number): string {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  kst.setUTCDate(kst.getUTCDate() + days);
  return kst.toISOString().slice(0, 10);
}

describe.skipIf(!connectionString)('Certification GraphQL API', () => {
  const { certifications, users } = schema;
  let app: INestApplication;
  let pool: Pool;
  let db: Db;
  let ownerId: string;
  let strangerId: string;
  let token: string;
  let strangerToken: string;

  beforeAll(async () => {
    if (!connectionString) throw new Error('TEST_DATABASE_URL is required');
    vi.stubEnv('DATABASE_URL', connectionString);
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('WEB_URL', 'http://127.0.0.1:3000');
    vi.stubEnv('JWT_ACCESS_SECRET', 'zst79-api-test-only-secret-value-000');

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
    strangerToken = jwt.sign({ sub: strangerId, role: 'USER' });
  });

  afterEach(async () => {
    const owners = [ownerId, strangerId];
    await db
      .delete(certifications)
      .where(inArray(certifications.userId, owners));
    await db.delete(users).where(inArray(users.id, owners));
  });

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

  const errorCode = (body: { errors?: { extensions: { code: string } }[] }) =>
    body.errors?.[0]?.extensions.code;

  it('creates, lists, updates and hard-deletes an owned certification', async () => {
    const created = await gql(
      `mutation ($input: CreateCertificationInput!) {
        createCertification(input: $input) { ${CERTIFICATION_FIELDS} }
      }`,
      {
        input: {
          name: '정보처리기사',
          issuer: '한국산업인력공단',
          scoreOrGrade: '기사',
          acquiredAt: '2025-06-13',
        },
      },
    );
    expect(created.errors).toBeUndefined();
    expect(created.data.createCertification).toMatchObject({
      name: '정보처리기사',
      issuer: '한국산업인력공단',
      expiresAt: null,
      daysUntilExpiry: null,
      isExpiringSoon: false,
    });
    const id = created.data.createCertification.id as string;

    const listed = await gql(`query { certifications { id name } }`);
    expect(listed.data.certifications).toEqual([{ id, name: '정보처리기사' }]);

    const expiresAt = kstDateOffset(10);
    const updated = await gql(
      `mutation ($id: ID!, $input: UpdateCertificationInput!) {
        updateCertification(id: $id, input: $input) { ${CERTIFICATION_FIELDS} }
      }`,
      { id, input: { expiresAt, issuer: null } },
    );
    expect(updated.data.updateCertification).toMatchObject({
      issuer: null,
      expiresAt,
      ...certificationExpiry(expiresAt, new Date()),
    });

    const deleted = await gql(
      `mutation ($id: ID!) { deleteCertification(id: $id) }`,
      { id },
    );
    expect(deleted.data.deleteCertification).toBe(true);

    const listedAfter = await gql(`query { certifications { id } }`);
    expect(listedAfter.data.certifications).toEqual([]);
  });

  it('hides another user certification and rejects a blank name', async () => {
    const created = await gql(
      `mutation ($input: CreateCertificationInput!) {
        createCertification(input: $input) { id }
      }`,
      { input: { name: 'TOEIC' } },
    );
    const id = created.data.createCertification.id as string;

    const stranger = await gql(
      `mutation ($id: ID!) { deleteCertification(id: $id) }`,
      { id },
      strangerToken,
    );
    expect(errorCode(stranger)).toBe('FORBIDDEN');

    const blank = await gql(
      `mutation ($input: CreateCertificationInput!) {
        createCertification(input: $input) { id }
      }`,
      { input: { name: '   ' } },
    );
    expect(errorCode(blank)).toBe('VALIDATION_ERROR');

    const inverted = await gql(
      `mutation ($input: CreateCertificationInput!) {
        createCertification(input: $input) { id }
      }`,
      {
        input: {
          name: 'TOEIC',
          acquiredAt: '2026-12-30',
          expiresAt: '2026-12-01',
        },
      },
    );
    expect(errorCode(inverted)).toBe('VALIDATION_ERROR');
    expect(inverted.errors?.[0]?.extensions?.fieldErrors).toMatchObject({
      expiresAt: '만료일은 취득일 이후여야 해요.',
    });
  });

  it('computes KST expiry fields for soon, later and expired dates', async () => {
    const soon = kstDateOffset(10);
    const later = kstDateOffset(40);
    const expired = kstDateOffset(-1);
    for (const [name, expiresAt] of [
      ['TOEIC', soon],
      ['OPIc', later],
      ['TEPS', expired],
    ] as const) {
      const created = await gql(
        `mutation ($input: CreateCertificationInput!) {
          createCertification(input: $input) { ${CERTIFICATION_FIELDS} }
        }`,
        { input: { name, expiresAt } },
      );
      expect(created.data.createCertification).toMatchObject({
        expiresAt,
        ...certificationExpiry(expiresAt, new Date()),
      });
    }
  });
});
