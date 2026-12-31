import { Injectable } from '@nestjs/common';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { GapResult } from './gap-analysis.js';
import type { Db } from '@/db/db.module.js';
import {
  applications,
  jobPostings,
  jobGapAnalyses,
} from '@/db/schema/index.js';

export type GapTransaction = Parameters<Parameters<Db['transaction']>[0]>[0];

function owned(userId: string) {
  return and(
    eq(applications.userId, userId),
    isNull(applications.deletedAt),
    eq(jobPostings.userId, userId),
    isNull(jobPostings.deletedAt),
  );
}

@Injectable()
export class GapAnalysisRepository {
  async read(tx: GapTransaction, userId: string, applicationId: string) {
    const [parent] = await tx
      .select({ job: jobPostings, status: applications.currentStatus })
      .from(applications)
      .innerJoin(jobPostings, eq(applications.jobPostingId, jobPostings.id))
      .where(and(eq(applications.id, applicationId), owned(userId)));
    return parent;
  }

  // The left join distinguishes an inaccessible parent from no prior analysis.
  readSaved(tx: GapTransaction, userId: string, ids: string[]) {
    return tx
      .select({
        id: applications.id,
        jobUpdatedAt: jobPostings.updatedAt,
        saved: jobGapAnalyses,
      })
      .from(applications)
      .innerJoin(jobPostings, eq(applications.jobPostingId, jobPostings.id))
      .leftJoin(
        jobGapAnalyses,
        eq(jobGapAnalyses.applicationId, applications.id),
      )
      .where(and(inArray(applications.id, ids), owned(userId)));
  }

  async save(
    tx: GapTransaction,
    userId: string,
    applicationId: string,
    jobId: string,
    result: GapResult,
    analysisInputHash: string,
  ) {
    const [job] = await tx
      .select({ id: jobPostings.id })
      .from(jobPostings)
      .where(
        and(
          eq(jobPostings.id, jobId),
          eq(jobPostings.userId, userId),
          isNull(jobPostings.deletedAt),
        ),
      );
    if (!job) return null;
    const values = {
      ...result,
      analysisInputHash,
      analyzedAt: sql`statement_timestamp()`,
      updatedAt: sql`statement_timestamp()`,
    };
    const [saved] = await tx
      .insert(jobGapAnalyses)
      .values({ applicationId, ...values })
      .onConflictDoUpdate({ target: jobGapAnalyses.applicationId, set: values })
      .returning();
    return saved;
  }
}

export type SavedGap = typeof jobGapAnalyses.$inferSelect;
