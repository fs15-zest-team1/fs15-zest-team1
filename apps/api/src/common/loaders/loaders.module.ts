import { Global, Module } from '@nestjs/common';
import { ScheduleModule } from '../../schedule/schedule.module.js';
import { UserModule } from '../../user/user.module.js';
import { LoaderFactory } from './loader.factory.js';

@Global()
@Module({
  imports: [ScheduleModule, UserModule],
  providers: [LoaderFactory],
  exports: [LoaderFactory],
})
export class LoadersModule {}
