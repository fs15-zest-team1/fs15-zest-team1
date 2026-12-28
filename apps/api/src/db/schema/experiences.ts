import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import type { ExperienceSourceMetadata } from '@zest/shared';
import { jobRoleCategory, users } from './users.js';

export const competencyAxis = pgEnum('competency_axis', [
  'PROBLEM_ANALYSIS',
  'DOMAIN_DESIGN',
  'EXECUTION_QUALITY',
  'DATA_IMPACT',
  'COLLAB_COMM',
  'OWNERSHIP_GROWTH',
]);

export const experienceSourceType = pgEnum('experience_source_type', [
  'INTERVIEW_CHAT',
  'GITHUB',
  'PORTFOLIO_TEXT',
  'MANUAL',
]);

const instant = (name: string) => timestamp(name, { withTimezone: true });

export const tags = pgTable(
  'tags',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 50 }).notNull(),
    axis: competencyAxis('axis').notNull(),
    targetCategory: jobRoleCategory('target_category'),
    description: varchar('description', { length: 255 }),
    isActive: boolean('is_active').notNull().default(true),
    displayOrder: integer('display_order').notNull().default(0),
    createdAt: instant('created_at').notNull().defaultNow(),
    updatedAt: instant('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex('tags_name_uk').on(t.name),
    index('tags_axis_idx').on(t.axis),
  ],
);

export const experiences = pgTable(
  'experiences',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    title: varchar('title', { length: 150 }).notNull(),
    roleTitle: varchar('role_title', { length: 100 }),
    periodStart: date('period_start'),
    periodEnd: date('period_end'),
    isOngoing: boolean('is_ongoing').notNull().default(false),
    toolsAndSkills: jsonb('tools_and_skills')
      .$type<string[]>()
      .notNull()
      .default([]),
    situation: text('situation').notNull(),
    task: text('task').notNull(),
    action: text('action').notNull(),
    result: text('result').notNull(),
    sourceType: experienceSourceType('source_type').notNull().default('MANUAL'),
    sourceUrl: varchar('source_url', { length: 500 }),
    sourceMetadata: jsonb('source_metadata').$type<ExperienceSourceMetadata>(),
    createdAt: instant('created_at').notNull().defaultNow(),
    updatedAt: instant('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    deletedAt: instant('deleted_at'),
  },
  (t) => [
    index('experiences_user_id_idx').on(t.userId),
    index('experiences_user_active_idx')
      .on(t.userId)
      .where(sql`${t.deletedAt} IS NULL`),
    index('experiences_user_source_url_idx')
      .on(t.userId, t.sourceUrl)
      .where(sql`${t.sourceUrl} IS NOT NULL AND ${t.deletedAt} IS NULL`),
    check(
      'experiences_period_ck',
      sql`${t.periodEnd} IS NULL OR ${t.periodStart} IS NULL OR ${t.periodStart} <= ${t.periodEnd}`,
    ),
    check(
      'experiences_ongoing_ck',
      sql`NOT ${t.isOngoing} OR ${t.periodEnd} IS NULL`,
    ),
  ],
);

export const experienceTags = pgTable(
  'experience_tags',
  {
    experienceId: uuid('experience_id')
      .notNull()
      .references(() => experiences.id, { onDelete: 'cascade' }),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'restrict' }),
    isAiSuggested: boolean('is_ai_suggested').notNull().default(false),
    createdAt: instant('created_at').notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.experienceId, t.tagId] })],
);
