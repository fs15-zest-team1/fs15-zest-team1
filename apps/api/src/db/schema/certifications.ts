import {
  date,
  index,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';

const instant = (name: string) => timestamp(name, { withTimezone: true });

export const certifications = pgTable(
  'certifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 100 }).notNull(),
    issuer: varchar('issuer', { length: 100 }),
    scoreOrGrade: varchar('score_or_grade', { length: 50 }),
    acquiredAt: date('acquired_at'),
    expiresAt: date('expires_at'),
    createdAt: instant('created_at').notNull().defaultNow(),
    updatedAt: instant('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index('certifications_user_id_idx').on(t.userId),
    index('certifications_user_expires_at_idx').on(t.userId, t.expiresAt),
  ],
);
