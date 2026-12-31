import { Module } from '@nestjs/common';
import { ApplicationModule } from '@/application/application.module.js';
import { CertificationModule } from '@/certification/certification.module.js';
import { AiModule } from '@/common/ai/ai.module.js';
import { ExperienceModule } from '@/experience/experience.module.js';
import { GapSources } from './gap-sources.js';
import { UserModule } from '@/user/user.module.js';
import { GapAnalysisRepository } from './gap-analysis.repository.js';
import {
  GapAnalysisResolver,
  ApplicationGapResolver,
} from './gap-analysis.resolver.js';
import { GapAnalysisService } from './gap-analysis.service.js';
import { GapAnalyzer } from './gap-analyzer.js';

@Module({
  imports: [
    ApplicationModule,
    AiModule,
    UserModule,
    ExperienceModule,
    CertificationModule,
  ],
  providers: [
    GapAnalysisRepository,
    GapAnalysisService,
    GapAnalyzer,
    GapSources,
    GapAnalysisResolver,
    ApplicationGapResolver,
  ],
  exports: [GapAnalysisService],
})
export class GapAnalysisModule {}
