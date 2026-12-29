import { Module } from '@nestjs/common';
import { ApplicationModule } from '../application/application.module.js';
import { CoverLetterRepository } from './cover-letter.repository.js';
import { CoverLetterResolver } from './cover-letter.resolver.js';
import { CoverLetterService } from './cover-letter.service.js';

@Module({
  imports: [ApplicationModule],
  providers: [CoverLetterResolver, CoverLetterService, CoverLetterRepository],
})
export class CoverLetterModule {}
