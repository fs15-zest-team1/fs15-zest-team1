import { Module } from '@nestjs/common';
import { JobPostingRepository } from './job-posting.repository.js';

@Module({
  providers: [JobPostingRepository],
  exports: [JobPostingRepository],
})
export class JobPostingModule {}
