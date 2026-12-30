import { sql } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { users, jobRoleCategory } from './users.js';

const instant = (name: string) => timestamp(name, { withTimezone: true });
const strings = (name: string) =>
  jsonb(name).$type<string[]>().notNull().default([]);

export const externalJobPostings = pgTable(
  'external_job_postings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sourceApi: varchar('source_api', { length: 50 }).notNull(),
    externalId: varchar('external_id', { length: 150 }).notNull(),
    companyName: varchar('company_name').notNull(),
    title: varchar('title').notNull(),
    roleCategory: jobRoleCategory('role_category'),
    location: varchar('location'),
    employmentType: varchar('employment_type'),
    deadlineAt: instant('deadline_at'),
    originalUrl: varchar('original_url'),
    summaryText: text('summary_text'),
    rawPayload: jsonb('raw_payload'),
    syncedAt: instant('synced_at').notNull().defaultNow(),
  },
  (t) => [
    unique('external_jobs_source_uk').on(t.sourceApi, t.externalId),
    index('external_jobs_title_idx').on(t.title),
    index('external_jobs_role_deadline_idx').on(t.roleCategory, t.deadlineAt),
    index('external_jobs_deadline_idx').on(t.deadlineAt),
  ],
);

export const jobPostings = pgTable(
  'job_postings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    clientRequestId: uuid('client_request_id'),
    clientRequestHash: varchar('client_request_hash', { length: 64 }),
    externalJobId: uuid('external_job_id').references(
      () => externalJobPostings.id,
      { onDelete: 'set null' },
    ),
    companyName: varchar('company_name', { length: 150 }).notNull(),
    positionTitle: varchar('position_title', { length: 150 }).notNull(),
    roleCategory: jobRoleCategory('role_category').notNull().default('DEV'),
    sourceUrl: varchar('source_url', { length: 500 }),
    rawContent: text('raw_content').notNull(),
    requiredSkills: strings('required_skills'),
    mainTasks: strings('main_tasks'),
    qualifications: strings('qualifications'),
    preferredQualifications: strings('preferred_qualifications'),
    deadlineAt: instant('deadline_at'),
    createdAt: instant('created_at').notNull().defaultNow(),
    updatedAt: instant('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    deletedAt: instant('deleted_at'),
  },
  (t) => [
    unique('jobs_user_request_uk').on(t.userId, t.clientRequestId),
    index('jobs_user_url_idx')
      .on(t.userId, t.sourceUrl)
      .where(sql`${t.sourceUrl} IS NOT NULL AND ${t.deletedAt} IS NULL`),
    uniqueIndex('jobs_user_external_uk')
      .on(t.userId, t.externalJobId)
      .where(sql`${t.externalJobId} IS NOT NULL AND ${t.deletedAt} IS NULL`),
  ],
);
