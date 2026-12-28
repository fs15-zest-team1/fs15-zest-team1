import { Global, Module } from '@nestjs/common';
import { ApplicationModule } from '../../application/application.module.js';
import { ExperienceModule } from '../../experience/experience.module.js';
import { JobPostingModule } from '../../job-posting/job-posting.module.js';
import { ScheduleModule } from '../../schedule/schedule.module.js';
import { UserModule } from '../../user/user.module.js';
import { LoaderFactory } from './loader.factory.js';

@Global()
@Module({
  imports: [
    ApplicationModule,
    ExperienceModule,
    JobPostingModule,
    ScheduleModule,
    UserModule,
  ],
  providers: [LoaderFactory],
  exports: [LoaderFactory],
})
export class LoadersModule {}
