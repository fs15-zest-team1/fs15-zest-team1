import { Module } from '@nestjs/common';
import { ApplicationModule } from '../application/application.module.js';
import { JobPostingModule } from '../job-posting/job-posting.module.js';
import { ApplicationDeletionResolver } from './application-deletion.resolver.js';
import { ApplicationDeletionService } from './application-deletion.service.js';

// APP-owned coordination module. JOB imports APP, so deleteApplication cannot
// live inside ApplicationModule without making the dependency circular.
@Module({
  imports: [ApplicationModule, JobPostingModule],
  providers: [ApplicationDeletionResolver, ApplicationDeletionService],
})
export class ApplicationDeletionModule {}
