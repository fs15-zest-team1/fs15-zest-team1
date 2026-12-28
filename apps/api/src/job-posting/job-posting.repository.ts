import { Inject, Injectable } from '@nestjs/common';
import { and, eq, getTableColumns, inArray, isNull } from 'drizzle-orm';
import { DB, type Db } from '../db/db.module.js';
import { applications, jobPostings } from '../db/schema/index.js';

export type JobPostingRow = typeof jobPostings.$inferSelect;

@Injectable()
export class JobPostingRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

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
