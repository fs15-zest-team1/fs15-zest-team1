import type { JobGapAnalysisResultSchema } from '@zest/shared';
import { sql } from 'drizzle-orm';
import {
  check,
  integer,
  jsonb,
  pgTable,
  timestamp,
  unique,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { applications } from './applications.js';

type Result = ReturnType<typeof JobGapAnalysisResultSchema.parse>;

export const jobGapAnalyses = pgTable(
  'job_gap_analyses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    overallFitScore: integer('overall_fit_score').notNull(),
    radarScores: jsonb('radar_scores').$type<Result['radarScores']>().notNull(),
    requirementChecks: jsonb('requirement_checks')
      .$type<Result['requirementChecks']>()
      .notNull(),
    recommendedExperiences: jsonb('recommended_experiences')
      .$type<Result['recommendedExperiences']>()
      .notNull(),
    analysisInputHash: varchar('analysis_input_hash', { length: 64 }).notNull(),
    analyzedAt: timestamp('analyzed_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique('job_gap_analyses_application_uk').on(t.applicationId),
    check(
      'job_gap_analyses_score_ck',
      sql`${t.overallFitScore} BETWEEN 0 AND 100`,
    ),
  ],
);
