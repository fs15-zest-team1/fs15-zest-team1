import { Injectable } from '@nestjs/common';
import { CertificationService } from '@/certification/certification.service.js';
import { ExperienceService } from '@/experience/experience.service.js';
import type {
  GapAnalysisRepository,
  GapTransaction,
} from './gap-analysis.repository.js';

@Injectable()
export class GapSources {
  constructor(
    private readonly experiences: ExperienceService,
    private readonly certifications: CertificationService,
  ) {}

  getCertifications(userId: string) {
    return this.certifications.getCertifications(userId);
  }

  readExperiences(tx: GapTransaction, userId: string) {
    return this.experiences.getOwnedExperiencesWithTags(userId, tx);
  }
}

export type GapInput = NonNullable<
  Awaited<ReturnType<GapAnalysisRepository['read']>>
> & {
  experiences: Awaited<ReturnType<GapSources['readExperiences']>>;
  certifications: Awaited<ReturnType<GapSources['getCertifications']>>;
};
