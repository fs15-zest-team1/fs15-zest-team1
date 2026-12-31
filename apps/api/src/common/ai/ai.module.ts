import { Module } from '@nestjs/common';
import { UserModule } from '@/user/user.module.js';
import { AiService } from './ai.service.js';
import { AiQuotaRepository } from './ai-quota.repository.js';
import { AiQuotaService } from './ai-quota.service.js';
import { AiUsageRepository } from './ai-usage.repository.js';

@Module({
  imports: [UserModule],
  providers: [AiService, AiQuotaService, AiQuotaRepository, AiUsageRepository],
  exports: [AiService],
})
export class AiModule {}
