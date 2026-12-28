import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Client } from 'pg';
import { expect, it } from 'vitest';
import { beginJobPostingTest } from '../../test/job-posting-db.js';
import { testEnv } from '../../test/test-env.js';
import * as schema from '../db/schema/index.js';
import { comparisonUrl, JobUrlRepository } from './job-url.repository.js';

const base = 'https://jobs.example/Dev?id=42#apply';
const stored =
  ' https://Jobs.Example:443/Dev?utm_source=a&id=42&fbclid=b#apply ';
const supplied = 'https://jobs.example/Dev?id=42&gclid=c&utm_medium=mail#apply';

it('원본 형태가 달라도 추적 파라미터만 제거해 비교한다', () => {
  expect(comparisonUrl(stored)).toBe(base);
  expect(comparisonUrl(supplied)).toBe(base);
  expect(comparisonUrl('http://JOBS.example:80/?id=a%20b&utm_source=x')).toBe(
    'http://jobs.example/?id=a%20b',
  );
});

it.each([
  ['??id=42', '??id=42'],
  ['?utm_medium=ad&?id=42', '??id=42'],
  ['?id=42&?gclid=one', '?id=42&?gclid=one'],
  ['?id=42&%3Fgclid=one', '?id=42&%3Fgclid=one'],
  ['?%75tm_source=a&fbclid=b', ''],
])('추적 키만 제거하고 키에 포함된 물음표는 보존한다 %s', (input, expected) => {
  const path = 'https://jobs.example/Dev';
  expect(comparisonUrl(path + input)).toBe(path + expected);
});

it.each([
  'http://jobs.example/Dev?id=42#apply',
  'https://jobs.example:8443/Dev?id=42#apply',
  'https://jobs.example/dev?id=42#apply',
  'https://jobs.example/Dev?id=43#apply',
  'https://jobs.example/Dev?id=42#other',
  'https://jobs.example/Dev?id=42&ref=1#apply',
])('공고 식별 정보는 유지한다 %s', (url) => {
  expect(comparisonUrl(url)).not.toBe(comparisonUrl(base));
});

it.each([null, undefined, '', '   ', 'invalid'])(
  '비교할 수 없는 입력을 건너뛴다 %s',
  (source) => {
    expect(comparisonUrl(source)).toBeNull();
  },
);

const connectionString = testEnv.TEST_DATABASE_URL;
it.skipIf(!connectionString)(
  '본인의 미삭제 건만 지원 생성 시각과 ID 역순으로 비교하고 원본을 유지한다',
  async () => {
    if (!connectionString) throw new Error('TEST_DATABASE_URL is required');
    const client = new Client({ connectionString });
    await client.connect();
    try {
      const db = drizzle(client, { schema });
      await beginJobPostingTest(client);
      const repo = new JobUrlRepository(db);
      const owner = randomUUID();
      const other = randomUUID();
      await db.insert(schema.users).values(
        [owner, other].map((id) => ({
          id,
          email: id + '@example.invalid',
          nickname: 'Tester',
        })),
      );
      const earlier = new Date('2026-12-01T00:00:00Z');
      const latest = new Date('2026-12-02T00:00:00Z');
      const posting = (userId = owner) => ({
        id: randomUUID(),
        userId,
        sourceUrl: stored,
        companyName: 'Fixture',
        positionTitle: 'Designer',
        rawContent: 'Fixture',
        roleCategory: 'DESIGN' as const,
      });
      const stale = posting();
      const first = posting();
      const closed = posting();
      const foreign = posting(other);
      const mixed = posting(other);
      const wrongParent = posting();
      const deleted = posting();
      const hidden = posting();
      await db
        .insert(schema.jobPostings)
        .values([
          stale,
          first,
          closed,
          foreign,
          mixed,
          wrongParent,
          { ...deleted, deletedAt: latest },
          hidden,
        ]);
      const [id1, id2] = [randomUUID(), randomUUID()].sort();
      const newer = new Date('2026-12-03T00:00:00Z');
      await db.insert(schema.applications).values([
        { userId: owner, jobPostingId: stale.id, createdAt: earlier },
        { id: id1, userId: owner, jobPostingId: first.id, createdAt: latest },
        {
          id: id2,
          userId: owner,
          jobPostingId: closed.id,
          createdAt: latest,
          currentStatus: 'REJECTED',
          closedAt: newer,
        },
        { userId: other, jobPostingId: foreign.id, createdAt: newer },
        { userId: owner, jobPostingId: mixed.id, createdAt: newer },
        { userId: other, jobPostingId: wrongParent.id, createdAt: newer },
        { userId: owner, jobPostingId: deleted.id, createdAt: newer },
        {
          userId: owner,
          jobPostingId: hidden.id,
          createdAt: newer,
          deletedAt: newer,
        },
      ]);
      expect(await repo.findLatestApplicationId(owner, supplied)).toBe(id2);
      expect(await repo.findLatestApplicationId(owner, base)).toBe(id2);
      expect(
        await repo.findLatestApplicationId(owner, base + '-other'),
      ).toBeNull();
      const [original] = await db
        .select()
        .from(schema.jobPostings)
        .where(eq(schema.jobPostings.id, closed.id));
      expect(original.sourceUrl).toBe(stored);
    } finally {
      await client.query('ROLLBACK');
      await client.end();
    }
  },
  30000,
);
