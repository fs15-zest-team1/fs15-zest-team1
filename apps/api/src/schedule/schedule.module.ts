import { Module } from '@nestjs/common';
import { ApplicationModule } from '@/application/application.module.js';
import { CertificationModule } from '@/certification/certification.module.js';
import { ScheduleExportController } from './schedule-export.controller.js';
import { ScheduleRepository } from './schedule.repository.js';
import {
  ApplicationSchedulesResolver,
  ScheduleResolver,
} from './schedule.resolver.js';
import { ScheduleService } from './schedule.service.js';

@Module({
  imports: [ApplicationModule, CertificationModule],
  controllers: [ScheduleExportController],
  providers: [
    ScheduleResolver,
    ApplicationSchedulesResolver,
    ScheduleService,
    ScheduleRepository,
  ],
  exports: [ScheduleRepository],
})
export class ScheduleModule {}
