import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { ApplicationService } from '../application/application.service.js';
import { AppError, ErrorCode } from '../common/app-error.js';
import { DB, type Db } from '../db/db.module.js';
import { JobDeletionService } from '../job-posting/job-deletion.service.js';

@Injectable()
export class ApplicationDeletionService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly applications: ApplicationService,
    private readonly jobs: JobDeletionService,
  ) {}

  // Deletes the application and its posting together (contract 6, #9). The
  // application is locked first and closed applications may be deleted too.
  async deleteApplication(
    userId: string,
    applicationId: string,
  ): Promise<boolean> {
    if (!z.guid().safeParse(applicationId).success) {
      throw new AppError(ErrorCode.NOT_FOUND, '지원 건을 찾을 수 없습니다.');
    }
    return this.db.transaction(
      async (tx) => {
        const { jobPostingId } = await this.applications.softDeleteApplication(
          tx,
          userId,
          applicationId,
        );
        return this.jobs.softDeleteJobPosting(tx, userId, jobPostingId);
      },
      { isolationLevel: 'read committed' },
    );
  }
}
