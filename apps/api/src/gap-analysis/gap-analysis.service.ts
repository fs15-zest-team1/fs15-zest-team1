import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { ApplicationService } from '@/application/application.service.js';
import { isClosedApplicationStatus } from '@/application/application-status.js';
import { AppError, ErrorCode } from '@/common/app-error.js';
import { GapSources } from './gap-sources.js';
import { GapAnalyzer } from './gap-analyzer.js';
import {
  analysisInputHash,
  gapResultFor,
  prepareGapProfile,
  presentGap,
  scoreGap,
} from './gap-analysis.js';
import { DB, type Db } from '@/db/db.module.js';
import { GapAnalysisRepository } from './gap-analysis.repository.js';

// The job, experiences and tag mappings must describe the same point in time.
// End the read transaction before calling AI or taking the APP write lock.
const READ_SNAPSHOT = {
  isolationLevel: 'repeatable read',
  accessMode: 'read only',
} as const;

function notFound() {
  return new AppError(
    ErrorCode.NOT_FOUND,
    '지원 건 또는 공고를 찾을 수 없습니다.',
  );
}

@Injectable()
export class GapAnalysisService {
  constructor(
    private readonly applications: ApplicationService,
    @Inject(DB) private readonly db: Db,
    private readonly repository: GapAnalysisRepository,
    private readonly sources: GapSources,
    private readonly analyzer: GapAnalyzer,
  ) {}

  private async input(userId: string, applicationId: string) {
    if (!z.guid().safeParse(applicationId).success) throw notFound();
    await this.applications.getApplication(userId, applicationId);
    const snapshot = await this.db.transaction(async (tx) => {
      const current = await this.repository.read(tx, userId, applicationId);
      if (!current) throw notFound();
      return {
        ...current,
        experiences: await this.sources.readExperiences(tx, userId),
      };
    }, READ_SNAPSHOT);
    // CertificationService owns its connection. Release the snapshot first.
    return {
      ...snapshot,
      certifications: await this.sources.getCertifications(userId),
    };
  }

  async get(userId: string, applicationId: string) {
    if (!z.guid().safeParse(applicationId).success) throw notFound();
    await this.applications.getApplication(userId, applicationId);
    const item = (await this.getMany(userId, [applicationId])).get(
      applicationId.toLowerCase(),
    );
    if (item === undefined) throw notFound();
    return item;
  }

  async getMany(userId: string, ids: string[]) {
    const { rows, experiences } = await this.db.transaction(async (tx) => {
      const rows = await this.repository.readSaved(tx, userId, ids);
      const experiences = rows.some((row) => row.saved)
        ? await this.sources.readExperiences(tx, userId)
        : null;
      return { rows, experiences };
    }, READ_SNAPSHOT);
    const profile = experiences
      ? prepareGapProfile({
          experiences,
          certifications: await this.sources.getCertifications(userId),
        })
      : null;
    return new Map(
      rows.map(
        ({ id, jobUpdatedAt, saved }) =>
          [
            id,
            saved && profile ? presentGap(saved, profile, jobUpdatedAt) : null,
          ] as const,
      ),
    );
  }

  async run(userId: string, applicationId: string) {
    const snapshot = await this.input(userId, applicationId);
    if (isClosedApplicationStatus(snapshot.status))
      throw new AppError(
        ErrorCode.APPLICATION_CLOSED,
        '종료된 지원 건은 분석할 수 없습니다.',
      );
    if (!snapshot.experiences.length) {
      const message = '분석하려면 경험을 한 개 이상 등록해 주세요.';
      throw new AppError(ErrorCode.VALIDATION_ERROR, message, {
        fieldErrors: { experiences: message },
      });
    }
    const hash = analysisInputHash(snapshot);
    const { data, remainingAiQuota } = await this.analyzer.generate(
      userId,
      snapshot,
    );
    const result = gapResultFor(snapshot.experiences).safeParse(data);
    if (!result.success)
      throw new AppError(
        ErrorCode.AI_UPSTREAM_ERROR,
        '분석 결과를 확인할 수 없습니다.',
      );
    // APP owns the first lock. Never write to a closed or removed application.
    const saved = await this.db.transaction(async (tx) => {
      const parent = await this.applications.lockActiveApplication(
        tx,
        userId,
        applicationId,
      );
      if (parent.jobPostingId !== snapshot.job.id) throw notFound();
      const scored = scoreGap(result.data);
      if (!scored) {
        const message =
          '공고의 요구 역량을 판단하기 어려워요. 주요 업무와 자격 요건을 보완해 주세요.';
        throw new AppError(ErrorCode.VALIDATION_ERROR, message, {
          fieldErrors: { jobPosting: message },
        });
      }
      const row = await this.repository.save(
        tx,
        userId,
        applicationId,
        parent.jobPostingId,
        scored,
        hash,
      );
      if (!row) throw notFound();
      return row;
    });
    const current = await this.input(userId, applicationId);
    return {
      gapAnalysis: presentGap(
        saved,
        prepareGapProfile(current),
        current.job.updatedAt,
      ),
      remainingAiQuota,
    };
  }
}
