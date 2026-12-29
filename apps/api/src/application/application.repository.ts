import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  count,
  desc,
  eq,
  getTableColumns,
  ilike,
  inArray,
  isNull,
  or,
  sql,
} from 'drizzle-orm';
import type { JobRoleCategory } from '../common/job-role-category.js';
import { DB, type Db } from '../db/db.module.js';
import {
  applications,
  applicationSchedules,
  applicationStatusHistories,
  jobPostings,
} from '../db/schema/index.js';
import type { ApplicationStatus } from './application-status.js';

export type ApplicationRow = typeof applications.$inferSelect;
// A listed application with its posting, read in the same statement.
export type ListedApplicationRow = ApplicationRow & {
  jobPosting: typeof jobPostings.$inferSelect;
};
export type ApplicationStatusHistoryRow =
  typeof applicationStatusHistories.$inferSelect;
export type ApplicationTransaction = Parameters<
  Parameters<Db['transaction']>[0]
>[0];

export type ApplicationListFilter = {
  status?: ApplicationStatus | null;
  roleCategory?: JobRoleCategory | null;
  query?: string | null;
};

// Matches the search text literally, so % and _ are not wildcards.
function containsPattern(text: string) {
  return `%${text.replace(/[\\%_]/g, '\\$&')}%`;
}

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

  // job_postings belongs to JOB; APP only reads it. The posting comes from the
  // same statement as the application, so a linked delete that commits while the
  // list is being resolved cannot leave a listed application without it.
  async findOwnedUndeleted(
    userId: string,
    filter: ApplicationListFilter = {},
  ): Promise<ListedApplicationRow[]> {
    const query = filter.query?.trim();
    const pattern = query ? containsPattern(query) : undefined;
    const rows = await this.db
      .select({
        application: getTableColumns(applications),
        jobPosting: getTableColumns(jobPostings),
      })
      .from(applications)
      .innerJoin(
        jobPostings,
        and(
          eq(jobPostings.id, applications.jobPostingId),
          eq(jobPostings.userId, applications.userId),
          isNull(jobPostings.deletedAt),
        ),
      )
      .where(
        and(
          eq(applications.userId, userId),
          isNull(applications.deletedAt),
          filter.status
            ? eq(applications.currentStatus, filter.status)
            : undefined,
          filter.roleCategory
            ? eq(jobPostings.roleCategory, filter.roleCategory)
            : undefined,
          pattern
            ? or(
                ilike(jobPostings.companyName, pattern),
                ilike(jobPostings.positionTitle, pattern),
              )
            : undefined,
        ),
      )
      .orderBy(desc(applications.createdAt), desc(applications.id));
    return rows.map(({ application, jobPosting }) => ({
      ...application,
      jobPosting,
    }));
  }

  countOwnedUndeletedByStatus(
    userId: string,
  ): Promise<{ status: ApplicationStatus; count: number }[]> {
    return this.db
      .select({ status: applications.currentStatus, count: count() })
      .from(applications)
      .innerJoin(
        jobPostings,
        and(
          eq(jobPostings.id, applications.jobPostingId),
          eq(jobPostings.userId, applications.userId),
          isNull(jobPostings.deletedAt),
        ),
      )
      .where(
        and(eq(applications.userId, userId), isNull(applications.deletedAt)),
      )
      .groupBy(applications.currentStatus);
  }

  // Newest first. The join hides histories of deleted or foreign applications.
  findStatusHistoriesByApplicationIds(
    userIds: string[],
    applicationIds: string[],
  ): Promise<(ApplicationStatusHistoryRow & { userId: string })[]> {
    return this.db
      .select({
        ...getTableColumns(applicationStatusHistories),
        userId: applications.userId,
      })
      .from(applicationStatusHistories)
      .innerJoin(
        applications,
        eq(applicationStatusHistories.applicationId, applications.id),
      )
      .where(
        and(
          inArray(applications.userId, userIds),
          inArray(applications.id, applicationIds),
          isNull(applications.deletedAt),
        ),
      )
      .orderBy(desc(applicationStatusHistories.sequenceNo));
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

  async lockOwnedUndeletedByJobPostingId(
    tx: ApplicationTransaction,
    userId: string,
    jobPostingId: string,
  ): Promise<ApplicationRow | undefined> {
    const [row] = await tx
      .select()
      .from(applications)
      .where(
        and(
          eq(applications.userId, userId),
          eq(applications.jobPostingId, jobPostingId),
          isNull(applications.deletedAt),
        ),
      )
      .for('update');
    return row;
  }

  // Existence probe only, like existsUndeletedById.
  async existsUndeletedByJobPostingId(
    jobPostingId: string,
    tx: ApplicationTransaction,
  ): Promise<boolean> {
    const [row] = await tx
      .select({ present: sql<number>`1` })
      .from(applications)
      .where(
        and(
          eq(applications.jobPostingId, jobPostingId),
          isNull(applications.deletedAt),
        ),
      );
    return row !== undefined;
  }

  // job_postings belongs to JOB; APP only reads it before creating.
  async hasOwnedUndeletedJobPosting(
    tx: ApplicationTransaction,
    userId: string,
    jobPostingId: string,
  ): Promise<boolean> {
    const [row] = await tx
      .select({ present: sql<number>`1` })
      .from(jobPostings)
      .where(
        and(
          eq(jobPostings.userId, userId),
          eq(jobPostings.id, jobPostingId),
          isNull(jobPostings.deletedAt),
        ),
      );
    return row !== undefined;
  }

  async existsUndeletedJobPosting(
    tx: ApplicationTransaction,
    jobPostingId: string,
  ): Promise<boolean> {
    const [row] = await tx
      .select({ present: sql<number>`1` })
      .from(jobPostings)
      .where(
        and(eq(jobPostings.id, jobPostingId), isNull(jobPostings.deletedAt)),
      );
    return row !== undefined;
  }

  // Returns undefined when the user has no such undeleted posting; a posting
  // without a deadline returns { deadlineAt: null }.
  async findJobPostingDeadline(
    tx: ApplicationTransaction,
    userId: string,
    jobPostingId: string,
  ): Promise<{ deadlineAt: Date | null } | undefined> {
    const [row] = await tx
      .select({ deadlineAt: jobPostings.deadlineAt })
      .from(jobPostings)
      .where(
        and(
          eq(jobPostings.userId, userId),
          eq(jobPostings.id, jobPostingId),
          isNull(jobPostings.deletedAt),
        ),
      );
    return row;
  }

  // The caller must hold the parent application's lock.
  async lockAutoDeadlineSchedule(
    tx: ApplicationTransaction,
    applicationId: string,
  ): Promise<{ id: string; scheduledAt: Date | null } | undefined> {
    const [row] = await tx
      .select({
        id: applicationSchedules.id,
        scheduledAt: applicationSchedules.scheduledAt,
      })
      .from(applicationSchedules)
      .where(
        and(
          eq(applicationSchedules.applicationId, applicationId),
          eq(applicationSchedules.isAutoGenerated, true),
        ),
      )
      .for('update');
    return row;
  }

  async insertAutoDeadlineSchedule(
    tx: ApplicationTransaction,
    schedule: Pick<
      typeof applicationSchedules.$inferInsert,
      'applicationId' | 'userId' | 'title' | 'scheduledAt'
    >,
  ): Promise<void> {
    await tx.insert(applicationSchedules).values({
      ...schedule,
      scheduleType: 'DOC_DEADLINE',
      isAutoGenerated: true,
    });
  }

  async updateAutoDeadlineSchedule(
    tx: ApplicationTransaction,
    scheduleId: string,
    scheduledAt: Date,
  ): Promise<void> {
    await tx
      .update(applicationSchedules)
      .set({ scheduledAt })
      .where(eq(applicationSchedules.id, scheduleId));
  }

  async deleteAutoDeadlineSchedule(
    tx: ApplicationTransaction,
    scheduleId: string,
  ): Promise<void> {
    await tx
      .delete(applicationSchedules)
      .where(eq(applicationSchedules.id, scheduleId));
  }

  async insertApplication(
    tx: ApplicationTransaction,
    application: Pick<
      typeof applications.$inferInsert,
      'userId' | 'jobPostingId'
    >,
  ): Promise<ApplicationRow> {
    const [row] = await tx.insert(applications).values(application).returning();
    return row;
  }

  async softDelete(
    tx: ApplicationTransaction,
    userId: string,
    applicationId: string,
  ): Promise<ApplicationRow | undefined> {
    const [row] = await tx
      .update(applications)
      .set({ deletedAt: sql`now()` })
      .where(ownedUndeletedApplication(userId, applicationId))
      .returning();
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
