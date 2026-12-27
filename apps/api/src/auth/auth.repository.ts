import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { DB, type Db } from '../db/db.module.js';
import { oauthAccounts, refreshTokens, users } from '../db/schema/index.js';
import type { UserRow } from '../user/user.repository.js';
import type { OAuthProfile } from './oauth-providers.js';

export type RefreshTokenRow = typeof refreshTokens.$inferSelect;
export type AuthTransaction = Parameters<Parameters<Db['transaction']>[0]>[0];

@Injectable()
export class AuthRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  transaction<T>(run: (tx: AuthTransaction) => Promise<T>): Promise<T> {
    return this.db.transaction(run);
  }

  async findUserByAccount(
    tx: AuthTransaction,
    profile: OAuthProfile,
  ): Promise<UserRow | undefined> {
    const [row] = await tx
      .select({ user: users })
      .from(oauthAccounts)
      .innerJoin(users, eq(users.id, oauthAccounts.userId))
      .where(
        and(
          eq(oauthAccounts.provider, profile.provider),
          eq(oauthAccounts.providerAccountId, profile.providerAccountId),
          isNull(users.deletedAt),
        ),
      );
    return row?.user;
  }

  async existsActiveEmail(
    tx: AuthTransaction,
    email: string,
  ): Promise<boolean> {
    const rows = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, email), isNull(users.deletedAt)));
    return rows.length > 0;
  }

  async createUser(
    tx: AuthTransaction,
    profile: OAuthProfile,
    role: UserRow['role'],
  ): Promise<UserRow> {
    const [user] = await tx
      .insert(users)
      .values({
        email: profile.email,
        nickname: profile.nickname.slice(0, 50),
        role,
      })
      .returning();
    await tx.insert(oauthAccounts).values({
      userId: user.id,
      provider: profile.provider,
      providerAccountId: profile.providerAccountId,
      providerUsername: profile.providerUsername,
    });
    return user;
  }

  async updateProviderUsername(
    tx: AuthTransaction,
    userId: string,
    providerUsername: string,
  ): Promise<void> {
    await tx
      .update(oauthAccounts)
      .set({ providerUsername })
      .where(eq(oauthAccounts.userId, userId));
  }

  async insertRefreshToken(
    tx: AuthTransaction,
    token: typeof refreshTokens.$inferInsert,
  ): Promise<string> {
    const [row] = await tx
      .insert(refreshTokens)
      .values(token)
      .returning({ id: refreshTokens.id });
    return row.id;
  }

  async lockRefreshToken(
    tx: AuthTransaction,
    tokenHash: string,
  ): Promise<RefreshTokenRow | undefined> {
    const [found] = await tx
      .select({ familyId: refreshTokens.familyId })
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, tokenHash));
    if (!found) return undefined;

    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${found.familyId}, 0))`,
    );

    const [row] = await tx
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, tokenHash));
    return row;
  }

  async findActiveUser(
    tx: AuthTransaction,
    userId: string,
  ): Promise<UserRow | undefined> {
    const [row] = await tx
      .select()
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.deletedAt)));
    return row;
  }

  async replaceRefreshToken(
    tx: AuthTransaction,
    id: string,
    replacedById: string,
  ): Promise<void> {
    await tx
      .update(refreshTokens)
      .set({ revokedAt: new Date(), replacedById })
      .where(eq(refreshTokens.id, id));
  }

  async existsActiveInFamily(
    tx: AuthTransaction,
    familyId: string,
  ): Promise<boolean> {
    const rows = await tx
      .select({ id: refreshTokens.id })
      .from(refreshTokens)
      .where(
        and(
          eq(refreshTokens.familyId, familyId),
          isNull(refreshTokens.revokedAt),
        ),
      )
      .limit(1);
    return rows.length > 0;
  }

  async revokeFamily(tx: AuthTransaction, familyId: string): Promise<void> {
    await tx
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(refreshTokens.familyId, familyId),
          isNull(refreshTokens.revokedAt),
        ),
      );
  }
}
