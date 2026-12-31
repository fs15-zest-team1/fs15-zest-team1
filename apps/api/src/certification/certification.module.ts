import { Module } from '@nestjs/common';
import { AuthModule } from '@/common/auth/auth.module.js';
import { CertificationRepository } from './certification.repository.js';
import { CertificationResolver } from './certification.resolver.js';
import { CertificationService } from './certification.service.js';

@Module({
  imports: [AuthModule],
  providers: [
    CertificationResolver,
    CertificationService,
    CertificationRepository,
  ],
  exports: [CertificationService],
})
export class CertificationModule {}
