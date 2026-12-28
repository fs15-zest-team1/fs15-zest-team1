import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { applications } from './applications.js';

const instant = (name: string) => timestamp(name, { withTimezone: true });

export const coverLetters = pgTable(
  'cover_letters',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    questionOrder: integer('question_order').notNull().default(1),
    questionText: text('question_text').notNull(),
    charLimit: integer('char_limit').notNull().default(700),
    includeSpaces: boolean('include_spaces').notNull().default(true),
    content: text('content').notNull().default(''),
    nextCitationNumber: integer('next_citation_number').notNull().default(1),
    isAiDraft: boolean('is_ai_draft').notNull().default(false),
    generationCount: integer('generation_count').notNull().default(0),
    createdAt: instant('created_at').notNull().defaultNow(),
    updatedAt: instant('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    unique('cover_letters_application_order_uk').on(
      t.applicationId,
      t.questionOrder,
    ),
    check('cover_letters_question_order_ck', sql`${t.questionOrder} >= 1`),
    check('cover_letters_char_limit_ck', sql`${t.charLimit} > 0`),
    check(
      'cover_letters_next_citation_number_ck',
      sql`${t.nextCitationNumber} >= 1`,
    ),
  ],
);
