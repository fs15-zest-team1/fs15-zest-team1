import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import type { ApplicationTransaction } from '../application/application.repository.js';
import { ApplicationService } from '../application/application.service.js';
import { AppError, ErrorCode } from '../common/app-error.js';
import { DB, type Db } from '../db/db.module.js';
import { JobPostingRepository } from './job-posting.repository.js';

const notFound = () =>
  new AppError(ErrorCode.NOT_FOUND, '공고를 찾을 수 없습니다.');

@Injectable()
export class JobDeletionService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly jobs: JobPostingRepository,
    private readonly applications: ApplicationService,
  ) {}

  async deleteJobPosting(userId: string, jobPostingId: string) {
    if (!z.guid().safeParse(jobPostingId).success) throw notFound();
    return this.db.transaction(async (tx) => {
      // Closed applications may also be deleted. Always lock APP before JOB.
      const application = await this.applications.lockApplicationByJobPostingId(
        tx,
        userId,
        jobPostingId,
      );
      await this.applications.softDeleteApplication(tx, userId, application.id);
      return this.softDeleteJobPosting(tx, userId, jobPostingId);
    });
  }

  // Both entry points call this after softDeleteApplication in the caller's tx.
  async softDeleteJobPosting(
    tx: ApplicationTransaction,
    userId: string,
    jobPostingId: string,
  ) {
    if (!z.guid().safeParse(jobPostingId).success) throw notFound();
    const deleted = await this.jobs.softDelete(tx, userId, jobPostingId);
    if (!deleted) throw notFound();
    return true;
  }
}
