import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { ApplicationService } from '../application/application.service.js';
import { DB, type Db } from '../db/db.module.js';
import { AppError, ErrorCode } from '../common/app-error.js';
import { JobPostingRepository } from './job-posting.repository.js';
import type {
  CreateJobPostingInput,
  UpdateJobPostingInput,
} from './job-registration.model.js';
import { createSchema, updateSchema, validate } from './job-validation.js';

const notFound = () =>
  new AppError(ErrorCode.NOT_FOUND, '공고를 찾을 수 없습니다.');

@Injectable()
export class JobRegistrationService {
  constructor(
    @Inject(DB) private db: Db,
    private jobs: JobPostingRepository,
    private applications: ApplicationService,
  ) {}

  async create(userId: string, input: CreateJobPostingInput) {
    const { clientRequestId, ...fields } = validate(createSchema, input);
    // Hash only the validated client fields in stable order, independent of later edits.
    const hash = createHash('sha256')
      .update(JSON.stringify(fields, Object.keys(fields).sort()))
      .digest('hex');
    try {
      return await this.db.transaction(async (tx) => {
        const posting = await this.jobs.insert(
          tx,
          userId,
          fields,
          clientRequestId,
          hash,
        );
        return this.applications.createApplication(tx, userId, posting.id);
      });
    } catch (error) {
      const cause = error instanceof Error ? error.cause : undefined;
      if (
        !cause ||
        typeof cause !== 'object' ||
        !('code' in cause) ||
        cause.code !== '23505' ||
        !('constraint' in cause) ||
        cause.constraint !== 'jobs_user_request_uk'
      )
        throw error;
    }
    // PostgreSQL rolls the failed insert back before the winning row is read.
    return this.db.transaction(async (tx) => {
      const original = await this.jobs.findRequest(tx, userId, clientRequestId);
      if (!original || original.deletedAt) throw notFound();
      const existing = await this.applications.lockApplicationByJobPostingId(
        tx,
        userId,
        original.id,
      );
      if (original.hash !== hash) {
        throw new AppError(
          ErrorCode.CONFLICT,
          '이미 다른 내용으로 등록한 요청입니다.',
        );
      }
      return existing;
    });
  }

  async update(userId: string, id: string, input: UpdateJobPostingInput) {
    if (!z.guid().safeParse(id).success) throw notFound();
    const patch = validate(updateSchema, input);
    return this.db.transaction(async (tx) => {
      const app = await this.applications.lockApplicationByJobPostingId(
        tx,
        userId,
        id,
      );
      await this.applications.lockActiveApplication(tx, userId, app.id);
      const posting = await this.jobs.update(tx, userId, id, patch);
      if (!posting) throw notFound();
      if (patch.deadlineAt !== undefined)
        await this.applications.syncDeadlineSchedule(tx, userId, id);
      return posting;
    });
  }
}
