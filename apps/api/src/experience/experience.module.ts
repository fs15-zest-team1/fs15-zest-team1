import { Module } from '@nestjs/common';
import { AiModule } from '../common/ai/ai.module.js';
import { AuthModule } from '../common/auth/auth.module.js';
import { ExperienceRepository } from './experience.repository.js';
import { ExperienceResolver, TagResolver } from './experience.resolver.js';
import { ExperienceService } from './experience.service.js';
import { ExtractionTokenService } from './extraction-token.service.js';
import { GraphQLDate } from './graphql-date.js';

@Module({
  imports: [AiModule, AuthModule],
  providers: [
    ExperienceResolver,
    TagResolver,
    ExperienceService,
    ExperienceRepository,
    ExtractionTokenService,
    GraphQLDate,
  ],
  exports: [ExperienceService, ExperienceRepository],
})
export class ExperienceModule {}
