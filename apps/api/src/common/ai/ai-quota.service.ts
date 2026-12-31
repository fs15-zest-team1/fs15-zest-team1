import { Injectable } from '@nestjs/common';
import { AppError, ErrorCode } from '@/common/app-error.js';
import { AiQuotaRepository } from './ai-quota.repository.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

function nextKstMidnight(now = Date.now()) {
  const nextDay = Math.floor((now + KST_OFFSET_MS) / DAY_MS) + 1;
  return new Date(nextDay * DAY_MS - KST_OFFSET_MS).toISOString();
}

@Injectable()
export class AiQuotaService {
  constructor(private readonly repo: AiQuotaRepository) {}

  async consume(userId: string) {
    const row = await this.repo.consume(userId);
    if (row) return { date: row.date, remaining: row.limit - row.used };

    const limit = await this.repo.findLimit(userId);
    if (limit === undefined)
      throw new AppError(ErrorCode.UNAUTHENTICATED, '로그인이 필요합니다.');
    throw new AppError(
      ErrorCode.AI_QUOTA_EXCEEDED,
      `일일 AI 사용 한도(${limit}회)를 모두 사용했습니다.`,
      {
        quotaLimit: limit,
        quotaUsed: limit,
        quotaResetAt: nextKstMidnight(),
      },
    );
  }

  restore(userId: string, date: string) {
    return this.repo.restore(userId, date);
  }
}
