import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { DB, type Db } from '../../db/db.module.js';
import { users } from '../../db/schema/index.js';

const todayKst = sql<string>`(now() AT TIME ZONE 'Asia/Seoul')::date`;
const usedToday = sql<number>`CASE WHEN ${users.quotaResetDate} >= ${todayKst} THEN ${users.dailyAiQuotaUsed} ELSE 0 END`;
@Injectable()
export class AiQuotaRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async consume(userId: string) {
    const [row] = await this.db
      .update(users)
      .set({
        dailyAiQuotaUsed: sql`${usedToday} + 1`,
        quotaResetDate: sql`GREATEST(${users.quotaResetDate}, ${todayKst})`,
      })
      .where(
        and(
          eq(users.id, userId),
          isNull(users.deletedAt),
          sql`${usedToday} < ${users.dailyAiQuotaLimit}`,
        ),
      )
      .returning({
        limit: users.dailyAiQuotaLimit,
        used: users.dailyAiQuotaUsed,
        date: users.quotaResetDate,
      });
    return row;
  }

  async restore(userId: string, date: string) {
    await this.db
      .update(users)
      .set({ dailyAiQuotaUsed: sql`${users.dailyAiQuotaUsed} - 1` })
      .where(
        and(
          eq(users.id, userId),
          eq(users.quotaResetDate, date),
          gt(users.dailyAiQuotaUsed, 0),
        ),
      );
  }

  async findLimit(userId: string) {
    const [row] = await this.db
      .select({ limit: users.dailyAiQuotaLimit })
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.deletedAt)));
    return row?.limit;
  }
}
