import {
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';

export const aiFeatureType = pgEnum('ai_feature_type', [
  'STAR_CHAT',
  'GITHUB_STAR',
  'PORTFOLIO_STAR',
  'TAGGING',
  'JOB_PARSE',
  'GAP_MATCH',
  'DRAFT',
  'FACT_CHECK',
  'MOCK_INTERVIEW_TURN',
  'MOCK_INTERVIEW_REPORT',
]);

export const aiCallStatus = pgEnum('ai_call_status', [
  'SUCCESS',
  'RATE_LIMITED',
  'TIMEOUT',
  'ERROR',
]);

export const aiUsageLogs = pgTable(
  'ai_usage_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    featureType: aiFeatureType('feature_type').notNull(),
    modelName: varchar('model_name', { length: 100 }).notNull(),
    tokensIn: integer('tokens_in').notNull().default(0),
    tokensOut: integer('tokens_out').notNull().default(0),
    latencyMs: integer('latency_ms').notNull(),
    status: aiCallStatus('status').notNull(),
    httpStatusCode: integer('http_status_code'),
    warningCount: integer('warning_count'),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('ai_usage_logs_user_created_idx').on(t.userId, t.createdAt),
    index('ai_usage_logs_feature_created_idx').on(t.featureType, t.createdAt),
    index('ai_usage_logs_status_created_idx').on(t.status, t.createdAt),
  ],
);
