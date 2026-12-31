import { Module } from '@nestjs/common';
import { JOB_PARSE_MAX_CHARS } from '@zest/shared';
import { ApplicationModule } from '@/application/application.module.js';
import { AiModule } from '@/common/ai/ai.module.js';
import { UserModule } from '@/user/user.module.js';
import { env } from '@/env.js';
import { JobInputService } from './job-input.service.js';
import { jobPageText } from './job-page-text.js';
import { JobParsingService } from './job-parsing.service.js';
import { JobPostingRepository } from './job-posting.repository.js';
import { JobPostingResolver } from './job-posting.resolver.js';
import { JobDeletionService } from './job-deletion.service.js';
import { JobRegistrationService } from './job-registration.service.js';
import { JobUrlRepository } from './job-url.repository.js';
import { PublicJobRepository } from './public-job.repository.js';
import { PublicJobResolver } from './public-job.resolver.js';
import { PublicJobService } from './public-job.service.js';

@Module({
  imports: [ApplicationModule, AiModule, UserModule],
  providers: [
    PublicJobRepository,
    PublicJobResolver,
    PublicJobService,
    JobPostingRepository,
    JobPostingResolver,
    JobRegistrationService,
    JobDeletionService,
    JobParsingService,
    JobUrlRepository,
    {
      provide: JobInputService,
      inject: [JobUrlRepository],
      useFactory: (urls: JobUrlRepository) =>
        new JobInputService(
          {
            timeoutMs: env.JOB_URL_TIMEOUT_MS,
            maxBytes: env.JOB_URL_MAX_BYTES,
            maxRedirects: env.JOB_URL_MAX_REDIRECTS,
            maxCharacters: JOB_PARSE_MAX_CHARS,
          },
          jobPageText,
          urls,
        ),
    },
  ],
  exports: [JobPostingRepository, JobDeletionService],
})
export class JobPostingModule {}
