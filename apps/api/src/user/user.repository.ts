import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { DB, type Db } from '@/db/db.module.js';
import { oauthAccounts, users } from '@/db/schema/index.js';

export type UserRow = typeof users.$inferSelect;

@Injectable()
export class UserRepository {
  constructor(@Inject(DB) private db: Db) {}

  async findActiveById(id: string) {
    const [row] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.id, id), isNull(users.deletedAt)));
    return row;
  }

  findActiveByIds(ids: readonly string[]): Promise<UserRow[]> {
    return this.db
      .select()
      .from(users)
      .where(and(inArray(users.id, [...ids]), isNull(users.deletedAt)));
  }

  async findOAuthAccount(userId: string) {
    const [row] = await this.db
      .select({
        provider: oauthAccounts.provider,
        providerUsername: oauthAccounts.providerUsername,
        createdAt: oauthAccounts.createdAt,
      })
      .from(oauthAccounts)
      .where(eq(oauthAccounts.userId, userId));
    return row ?? null;
  }

  async updateProfile(
    id: string,
    profile: Partial<
      Pick<UserRow, 'nickname' | 'preferredCategory' | 'githubUsername'>
    >,
  ): Promise<UserRow | undefined> {
    const [row] = await this.db
      .update(users)
      .set({ ...profile, updatedAt: new Date() })
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
      .returning();
    return row;
  }

  async updateAiConsent(
    id: string,
    consent: Pick<UserRow, 'aiConsentAt' | 'aiConsentVersion'>,
  ): Promise<UserRow | undefined> {
    const [row] = await this.db
      .update(users)
      .set(consent)
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
      .returning();
    return row;
  }
}
