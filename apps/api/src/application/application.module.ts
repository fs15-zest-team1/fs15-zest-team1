import { Module } from '@nestjs/common';
import { ApplicationRepository } from './application.repository.js';
import { ApplicationResolver } from './application.resolver.js';
import { ApplicationService } from './application.service.js';

@Module({
  providers: [ApplicationResolver, ApplicationService, ApplicationRepository],
  exports: [ApplicationService, ApplicationRepository],
})
export class ApplicationModule {}
