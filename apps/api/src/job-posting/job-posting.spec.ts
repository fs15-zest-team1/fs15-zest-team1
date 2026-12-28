import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import {
  GraphQLSchemaBuilderModule,
  GraphQLSchemaFactory,
} from '@nestjs/graphql';
import { Test } from '@nestjs/testing';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Client } from 'pg';
import { expect, it, vi } from 'vitest';
import { beginJobPostingTest } from '../../test/job-posting-db.js';
import { testEnv } from '../../test/test-env.js';
import * as schema from '../db/schema/index.js';
import { JobPosting } from './job-posting.model.js';
import { JobPostingRepository } from './job-posting.repository.js';

// The repository gets its client from the test, without booting the app pool.
vi.mock('../db/db.module.js', () => ({ DB: Symbol('DB') }));

it('matches the JobPosting contract without exposing owner or deletion fields', async () => {
  const builder = await Test.createTestingModule({
    imports: [GraphQLSchemaBuilderModule],
  }).compile();
  try {
    const gql = await builder.get(GraphQLSchemaFactory).create([], {
      orphanedTypes: [JobPosting],
      skipCheck: true,
    });
    const type = gql.getType('JobPosting');
    if (!type || !('getFields' in type)) throw new Error('Missing JobPosting');
    const fields = Object.values(type.getFields()).map((field) => [
      field.name,
      String(field.type),
    ]);
    expect(Object.fromEntries(fields)).toEqual({
      id: 'ID!',
      externalJobId: 'ID',
      companyName: 'String!',
      positionTitle: 'String!',
      roleCategory: 'JobRoleCategory!',
      sourceUrl: 'String',
      rawContent: 'String!',
      requiredSkills: '[String!]!',
      mainTasks: '[String!]!',
      qualifications: '[String!]!',
      preferredQualifications: '[String!]!',
      deadlineAt: 'DateTime',
      createdAt: 'DateTime!',
      updatedAt: 'DateTime!',
    });
  } finally {
    await builder.close();
  }
});

it('scopes the batch to the owner and deduplicates IDs even without a test DB', async () => {
  const client = new Client();
  const query = vi.fn().mockResolvedValue({ rows: [] });
  client.query = query;
  const repo = new JobPostingRepository(drizzle(client, { schema }));
  const owner = randomUUID();
  const first = randomUUID();
  const second = randomUUID();

  expect(await repo.findOwnedByIds(owner, [])).toEqual([]);
  expect(query).not.toHaveBeenCalled();
  await repo.findOwnedByIds(owner, [first, second, first]);
  expect(query).toHaveBeenCalledTimes(1);
  const [{ text }, params] = query.mock.calls[0];
  expect(params).toEqual([owner, first, second]);
  expect(text).toContain(
    '"applications"."job_posting_id" = "job_postings"."id"',
  );
  expect(text).toContain('"job_postings"."user_id" = $1');
  expect(text).toContain('"applications"."user_id" = "job_postings"."user_id"');
  expect(text).toContain('"job_postings"."deleted_at" is null');
  expect(text).toContain('"applications"."deleted_at" is null');
});

const connectionString = testEnv.TEST_DATABASE_URL;

it.skipIf(!connectionString)(
  'loads only owned, undeleted postings with a readable application in one query',
  async () => {
    if (!connectionString) throw new Error('TEST_DATABASE_URL is required');
    const client = new Client({ connectionString });
    await client.connect();
    try {
      const db = drizzle(client, { schema });
      await beginJobPostingTest(client);
      const owner = randomUUID();
      const other = randomUUID();
      await db.insert(schema.users).values(
        [owner, other].map((id) => ({
          id,
          email: `${id}@example.invalid`,
          nickname: 'Fixture',
        })),
      );
      const posting = (userId: string) => ({
        id: randomUUID(),
        userId,
        companyName: 'Zest',
        positionTitle: 'QA',
        roleCategory: 'QA' as const,
        rawContent: 'Test',
      });
      const active = posting(owner);
      const closed = posting(owner);
      const foreign = posting(other);
      const deleted = { ...posting(owner), deletedAt: new Date() };
      const hidden = posting(owner);
      const mismatched = posting(owner);
      const orphan = posting(owner);
      const jobs = [
        active,
        closed,
        foreign,
        deleted,
        hidden,
        mismatched,
        orphan,
      ];
      await db.insert(schema.jobPostings).values(jobs);
      await db.insert(schema.applications).values([
        { userId: owner, jobPostingId: active.id },
        {
          userId: owner,
          jobPostingId: closed.id,
          currentStatus: 'REJECTED',
          closedAt: new Date(),
        },
        { userId: other, jobPostingId: foreign.id },
        { userId: owner, jobPostingId: deleted.id },
        { userId: owner, jobPostingId: hidden.id, deletedAt: new Date() },
        { userId: other, jobPostingId: mismatched.id },
      ]);
      const repo = new JobPostingRepository(db);
      const query = vi.spyOn(client, 'query');
      expect(await repo.findOwnedByIds(owner, [])).toEqual([]);
      expect(query).not.toHaveBeenCalled();
      const ids = [...jobs.map((job) => job.id), active.id, randomUUID()];
      const rows: JobPosting[] = await repo.findOwnedByIds(owner, ids);
      expect(query).toHaveBeenCalledTimes(1);
      expect(rows.map((row) => row.id).sort()).toEqual(
        [active.id, closed.id].sort(),
      );
      expect(await repo.findOwnedByIds(other, ids)).toMatchObject([
        { id: foreign.id },
      ]);
    } finally {
      vi.restoreAllMocks();
      await client.query('ROLLBACK');
      await client.end();
    }
  },
  30000,
);
