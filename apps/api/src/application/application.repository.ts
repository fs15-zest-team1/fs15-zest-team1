import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, getTableColumns, isNull, sql } from 'drizzle-orm';
import { DB, type Db } from '../db/db.module.js';
import {
  applications,
  applicationStatusHistories,
} from '../db/schema/index.js';
import type { ApplicationStatus } from './application-status.js';

export type ApplicationRow = typeof applications.$inferSelect;
export type ApplicationStatusHistoryRow =
  typeof applicationStatusHistories.$inferSelect;
export type ApplicationTransaction = Parameters<
  Parameters<Db['transaction']>[0]
>[0];

type StatusUpdate = {
  toStatus: ApplicationStatus;
  initializeAppliedAt: boolean;
  closedAt: 'set' | 'clear' | 'preserve';
};

function ownedUndeletedApplication(userId: string, applicationId: string) {
  return and(
    eq(applications.userId, userId),
    eq(applications.id, applicationId),
    isNull(applications.deletedAt),
  );
}

@Injectable()
export class ApplicationRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async findOwnedUndeletedById(
    userId: string,
    applicationId: string,
    tx?: ApplicationTransaction,
  ): Promise<ApplicationRow | undefined> {
    const [row] = await (tx ?? this.db)
      .select()
      .from(applications)
      .where(ownedUndeletedApplication(userId, applicationId));
    return row;
  }

  // Only an existence probe after an owner-scoped lookup fails. No resource data
  // is selected, so the service can distinguish FORBIDDEN from NOT_FOUND.
  async existsUndeletedById(
    applicationId: string,
    tx?: ApplicationTransaction,
  ): Promise<boolean> {
    const [row] = await (tx ?? this.db)
      .select({ present: sql<number>`1` })
      .from(applications)
      .where(
        and(eq(applications.id, applicationId), isNull(applications.deletedAt)),
      );
    return row !== undefined;
  }

  async lockOwnedUndeletedById(
    tx: ApplicationTransaction,
    userId: string,
    applicationId: string,
  ): Promise<ApplicationRow | undefined> {
    const [row] = await tx
      .select()
      .from(applications)
      .where(ownedUndeletedApplication(userId, applicationId))
      .for('update');
    return row;
  }

  async findLatestStatusHistory(
    tx: ApplicationTransaction,
    userId: string,
    applicationId: string,
  ): Promise<ApplicationStatusHistoryRow | undefined> {
    const [row] = await tx
      .select(getTableColumns(applicationStatusHistories))
      .from(applicationStatusHistories)
      .innerJoin(
        applications,
        eq(applicationStatusHistories.applicationId, applications.id),
      )
      .where(ownedUndeletedApplication(userId, applicationId))
      .orderBy(desc(applicationStatusHistories.sequenceNo))
      .limit(1);
    return row;
  }

  async findStatusHistories(
    userId: string,
    applicationId: string,
  ): Promise<ApplicationStatusHistoryRow[] | undefined> {
    const rows = await this.db
      .select({ history: getTableColumns(applicationStatusHistories) })
      .from(applications)
      .leftJoin(
        applicationStatusHistories,
        eq(applicationStatusHistories.applicationId, applications.id),
      )
      .where(ownedUndeletedApplication(userId, applicationId))
      .orderBy(desc(applicationStatusHistories.sequenceNo));

    // A missing parent is different from an existing parent with no histories.
    if (rows.length === 0) return undefined;
    return rows.flatMap(({ history }) => (history === null ? [] : [history]));
  }

  async updateStatus(
    tx: ApplicationTransaction,
    userId: string,
    applicationId: string,
    update: StatusUpdate,
  ): Promise<ApplicationRow | undefined> {
    const [row] = await tx
      .update(applications)
      .set({
        currentStatus: update.toStatus,
        appliedAt: update.initializeAppliedAt
          ? sql`coalesce(${applications.appliedAt}, now())`
          : undefined,
        closedAt:
          update.closedAt === 'set'
            ? sql`now()`
            : update.closedAt === 'clear'
              ? null
              : undefined,
      })
      .where(ownedUndeletedApplication(userId, applicationId))
      .returning();
    return row;
  }

  async insertStatusHistory(
    tx: ApplicationTransaction,
    history: Pick<
      typeof applicationStatusHistories.$inferInsert,
      'applicationId' | 'sequenceNo' | 'fromStatus' | 'toStatus' | 'memo'
    >,
  ): Promise<void> {
    await tx.insert(applicationStatusHistories).values(history);
  }

  async updateNotes(
    tx: ApplicationTransaction,
    userId: string,
    applicationId: string,
    notes: string | null,
  ): Promise<ApplicationRow | undefined> {
    const [row] = await tx
      .update(applications)
      .set({ notes })
      .where(ownedUndeletedApplication(userId, applicationId))
      .returning();
    return row;
  }
}
