import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { AppError, ErrorCode } from '@/common/app-error.js';
import { ApplicationService } from '@/application/application.service.js';
import { DB, type Db } from '@/db/db.module.js';
import { importFields } from './public-job-import.js';
import { PublicJobRepository } from './public-job.repository.js';
import type {
  PublicJobPostingFilterInput,
  PublicJobPostingConnection,
} from './public-job.model.js';

@Injectable()
export class PublicJobService {
  constructor(
    private readonly repo: PublicJobRepository,
    @Inject(DB) private readonly db: Db,
    private readonly applications: ApplicationService,
  ) {}

  async importPosting(userId: string, id: string) {
    if (!z.guid().safeParse(id).success)
      throw new AppError(ErrorCode.VALIDATION_ERROR, '잘못된 공고 ID입니다.');
    try {
      return await this.db.transaction(async (tx) => {
        const current = await this.repo.find(id, userId, tx);
        if (current?.importedApplicationId)
          throw this.duplicate(current.importedApplicationId);
        const source = await this.repo.source(tx, id);
        if (!source)
          throw new AppError(ErrorCode.NOT_FOUND, '공고를 찾을 수 없습니다.');
        const jobId = await this.repo.insert(
          tx,
          userId,
          id,
          importFields(source),
        );
        return this.applications.createApplication(tx, userId, jobId);
      });
    } catch (error) {
      const cause = error instanceof Error ? error.cause : undefined;
      if (
        !cause ||
        typeof cause !== 'object' ||
        !('code' in cause) ||
        cause.code !== '23505' ||
        !('constraint' in cause) ||
        cause.constraint !== 'jobs_user_external_uk'
      )
        throw error;
    }
    // The concurrent winner may already be deleted. Never guess an ID.
    const winner = await this.repo.find(id, userId);
    throw this.duplicate(winner?.importedApplicationId);
  }

  private duplicate(existingId?: string | null) {
    return existingId
      ? new AppError(ErrorCode.CONFLICT, '이미 지원함에 담은 공고입니다.', {
          existingId,
        })
      : new AppError(
          ErrorCode.CONFLICT,
          '지원함이 변경되었습니다. 다시 확인해 주세요.',
        );
  }

  async detail(id: string, userId?: string) {
    if (!z.guid().safeParse(id).success)
      throw new AppError(ErrorCode.VALIDATION_ERROR, '잘못된 공고 ID입니다.');
    const job = await this.repo.find(id, userId);
    if (!job)
      throw new AppError(ErrorCode.NOT_FOUND, '공고를 찾을 수 없습니다.');
    return job;
  }
  async list(
    filter: PublicJobPostingFilterInput,
    userId?: string,
  ): Promise<PublicJobPostingConnection> {
    const limit = filter.limit ?? 20;
    if (
      limit < 1 ||
      limit > 50 ||
      (filter.cursor != null && !z.guid().safeParse(filter.cursor).success)
    ) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        '페이지 크기(1~50) 또는 커서를 확인해 주세요.',
      );
    }
    const rows = await this.repo.list(filter, limit + 1, userId);
    const items = rows.slice(0, limit);
    const hasNextPage = rows.length > limit;
    return {
      items,
      hasNextPage,
      nextCursor: hasNextPage ? items[limit - 1].id : null,
    };
  }
}
