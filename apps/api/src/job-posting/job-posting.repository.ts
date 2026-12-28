import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  eq,
  getTableColumns,
  inArray,
  isNotNull,
  isNull,
  sql,
} from 'drizzle-orm';
import { DB, type Db } from '../db/db.module.js';
import { applications, jobPostings } from '../db/schema/index.js';

import type { ApplicationTransaction } from '../application/application.repository.js';
import type { PostingData } from './job-validation.js';

export type JobPostingRow = typeof jobPostings.$inferSelect;

@Injectable()
export class JobPostingRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async insert(
    tx: ApplicationTransaction,
    userId: string,
    data: PostingData,
    clientRequestId: string,
    clientRequestHash: string,
  ) {
    const [created] = await tx
      .insert(jobPostings)
      .values({ ...data, userId, clientRequestId, clientRequestHash })
      .returning({ id: jobPostings.id });
    return created;
  }

  async findRequest(
    tx: ApplicationTransaction,
    userId: string,
    requestId: string,
  ) {
    // Deleted keys remain reserved. A retry must never restore them.
    const [row] = await tx
      .select({
        id: jobPostings.id,
        deletedAt: jobPostings.deletedAt,
        hash: jobPostings.clientRequestHash,
      })
      .from(jobPostings)
      .where(
        and(
          eq(jobPostings.userId, userId),
          eq(jobPostings.clientRequestId, requestId),
        ),
      );
    return row;
  }

  async update(
    tx: ApplicationTransaction,
    userId: string,
    id: string,
    patch: Partial<PostingData>,
  ) {
    const [updated] = await tx
      .update(jobPostings)
      .set(patch)
      .where(
        and(
          eq(jobPostings.id, id),
          eq(jobPostings.userId, userId),
          isNull(jobPostings.deletedAt),
        ),
      )
      .returning();
    return updated;
  }

  async softDelete(
    tx: ApplicationTransaction,
    userId: string,
    jobPostingId: string,
  ): Promise<{ id: string } | undefined> {
    // Guard the exported function against deleting a posting on its own.
    const [deleted] = await tx
      .update(jobPostings)
      .set({ deletedAt: sql`now()` })
      .from(applications)
      .where(
        and(
          eq(jobPostings.id, jobPostingId),
          eq(jobPostings.userId, userId),
          isNull(jobPostings.deletedAt),
          eq(applications.jobPostingId, jobPostings.id),
          eq(applications.userId, userId),
          isNotNull(applications.deletedAt),
        ),
      )
      .returning({ id: jobPostings.id });
    return deleted;
  }

  // One request owner per batch. The loader maps the returned rows by id.
  async findOwnedByIds(
    userId: string,
    ids: readonly string[],
  ): Promise<JobPostingRow[]> {
    if (!ids.length) return [];
    return this.db
      .select(getTableColumns(jobPostings))
      .from(jobPostings)
      .innerJoin(
        applications,
        and(
          eq(applications.jobPostingId, jobPostings.id),
          eq(applications.userId, jobPostings.userId),
          isNull(applications.deletedAt),
        ),
      )
      .where(
        and(
          eq(jobPostings.userId, userId),
          isNull(jobPostings.deletedAt),
          inArray(jobPostings.id, [...new Set(ids)]),
        ),
      );
  }
}
