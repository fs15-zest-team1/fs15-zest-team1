import { Global, Module } from '@nestjs/common';
import { ApplicationModule } from '../../application/application.module.js';
import { ScheduleModule } from '../../schedule/schedule.module.js';
import { UserModule } from '../../user/user.module.js';
import { LoaderFactory } from './loader.factory.js';

@Global()
@Module({
  imports: [ApplicationModule, ScheduleModule, UserModule],
  providers: [LoaderFactory],
  exports: [LoaderFactory],
})
export class LoadersModule {}
