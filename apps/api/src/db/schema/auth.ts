import {
  index,
  pgEnum,
  pgTable,
  timestamp,
  unique,
  uuid,
  varchar,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';

const instant = (name: string) => timestamp(name, { withTimezone: true });

export const oauthProvider = pgEnum('oauth_provider', ['GOOGLE', 'GITHUB']);

export const oauthAccounts = pgTable(
  'oauth_accounts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: oauthProvider('provider').notNull(),
    providerAccountId: varchar('provider_account_id', {
      length: 255,
    }).notNull(),
    providerUsername: varchar('provider_username', { length: 100 }),
    createdAt: instant('created_at').notNull().defaultNow(),
  },
  (t) => [
    unique('oauth_accounts_provider_account_uk').on(
      t.provider,
      t.providerAccountId,
    ),
  ],
);

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id').notNull(),
    replacedById: uuid('replaced_by_id')
      .unique()
      .references((): AnyPgColumn => refreshTokens.id, {
        onDelete: 'set null',
      }),
    tokenHash: varchar('token_hash', { length: 255 }).notNull().unique(),
    expiresAt: instant('expires_at').notNull(),
    revokedAt: instant('revoked_at'),
    userAgent: varchar('user_agent', { length: 255 }),
    createdAt: instant('created_at').notNull().defaultNow(),
  },
  (t) => [
    index('refresh_tokens_user_idx').on(t.userId),
    index('refresh_tokens_family_idx').on(t.familyId),
    index('refresh_tokens_expires_idx').on(t.expiresAt),
  ],
);
