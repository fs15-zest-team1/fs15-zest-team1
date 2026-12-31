import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gte, isNull, or, sql, getTableColumns } from 'drizzle-orm';
import type { ApplicationTransaction } from '@/application/application.repository.js';
import type { importFields } from './public-job-import.js';
import { DB, type Db } from '@/db/db.module.js';
import {
  externalJobPostings as jobs,
  jobPostings,
  applications,
} from '@/db/schema/index.js';
import type { PublicJobPostingFilterInput } from './public-job.model.js';

const { rawPayload: _raw, ...fields } = getTableColumns(jobs);
@Injectable()
export class PublicJobRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  // Read the viewer's import in the same query. Never expose a foreign
  // application ID, a soft-deleted pair, or a provider's raw payload.
  private postings(userId?: string, db: Db | ApplicationTransaction = this.db) {
    return db
      .select({ ...fields, importedApplicationId: applications.id })
      .from(jobs)
      .leftJoin(
        jobPostings,
        userId
          ? and(
              eq(jobPostings.externalJobId, jobs.id),
              eq(jobPostings.userId, userId),
              isNull(jobPostings.deletedAt),
            )
          : sql`false`,
      )
      .leftJoin(
        applications,
        and(
          eq(applications.jobPostingId, jobPostings.id),
          eq(applications.userId, jobPostings.userId),
          isNull(applications.deletedAt),
        ),
      );
  }

  async source(tx: ApplicationTransaction, id: string) {
    const [source] = await tx
      .select()
      .from(jobs)
      .where(and(eq(jobs.sourceApi, 'SEED'), eq(jobs.id, id)));
    return source;
  }

  async insert(
    tx: ApplicationTransaction,
    userId: string,
    externalJobId: string,
    data: ReturnType<typeof importFields>,
  ) {
    const [created] = await tx
      .insert(jobPostings)
      .values({ ...data, userId, externalJobId })
      .returning({ id: jobPostings.id });
    return created.id;
  }

  async find(
    id: string,
    userId?: string,
    db: Db | ApplicationTransaction = this.db,
  ) {
    const [row] = await this.postings(userId, db).where(
      and(eq(jobs.sourceApi, 'SEED'), eq(jobs.id, id)),
    );
    return row;
  }
  list(filter: PublicJobPostingFilterInput, count: number, userId?: string) {
    const q = filter.query?.trim();
    const deadline = sql`coalesce(${jobs.deadlineAt}, 'infinity'::timestamptz)`;
    // Keep PostgreSQL's timestamp precision when comparing equal deadlines.
    const after = filter.cursor
      ? sql`(${deadline}, ${jobs.id}) > (select coalesce(deadline_at, 'infinity'::timestamptz), id from ${jobs} where source_api = 'SEED' and id = ${filter.cursor})`
      : undefined;
    return this.postings(userId)
      .where(
        and(
          eq(jobs.sourceApi, 'SEED'),
          filter.roleCategory
            ? eq(jobs.roleCategory, filter.roleCategory)
            : undefined,
          filter.sourceApi ? eq(jobs.sourceApi, filter.sourceApi) : undefined,
          filter.includeExpired
            ? undefined
            : or(isNull(jobs.deadlineAt), gte(jobs.deadlineAt, sql`now()`)),
          q
            ? or(
                sql`strpos(lower(${jobs.title}), lower(${q})) > 0`,
                sql`strpos(lower(${jobs.companyName}), lower(${q})) > 0`,
              )
            : undefined,
          after,
        ),
      )
      .orderBy(deadline, jobs.id)
      .limit(count);
  }
}
