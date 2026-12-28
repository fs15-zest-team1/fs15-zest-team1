import { Module } from '@nestjs/common';
import { AiModule } from '../common/ai/ai.module.js';
import { ExperienceRepository } from './experience.repository.js';
import { ExperienceResolver, TagResolver } from './experience.resolver.js';
import { ExperienceService } from './experience.service.js';
import { GraphQLDate } from './graphql-date.js';

@Module({
  imports: [AiModule],
  providers: [
    ExperienceResolver,
    TagResolver,
    ExperienceService,
    ExperienceRepository,
    GraphQLDate,
  ],
  exports: [ExperienceService, ExperienceRepository],
})
export class ExperienceModule {}
