import Anthropic, {
  APIConnectionTimeoutError,
  APIError,
} from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { Injectable, Logger } from '@nestjs/common';
import { env } from '@/env.js';
import { AppError, ErrorCode } from '@/common/app-error.js';
import { AiQuotaService } from './ai-quota.service.js';
import { AiUsageRepository } from './ai-usage.repository.js';
import type { AiGenerateInput, AiGenerateResult } from './ai.types.js';

const MAX_ATTEMPTS = 2;

function describeError(error: unknown) {
  const httpStatusCode =
    error instanceof APIError
      ? (error.status as number | undefined)
      : undefined;
  const isTimeout = error instanceof APIConnectionTimeoutError;
  const isRateLimited = httpStatusCode === 429;
  const status = isTimeout
    ? ('TIMEOUT' as const)
    : isRateLimited
      ? ('RATE_LIMITED' as const)
      : ('ERROR' as const);
  const isBadRequest =
    httpStatusCode !== undefined && httpStatusCode < 500 && !isRateLimited;

  return {
    status,
    httpStatusCode,
    errorMessage:
      error instanceof Error ? error.constructor.name : 'UnknownError',
    canRetry: !isTimeout && !isBadRequest,
  };
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly client =
    env.ANTHROPIC_API_KEY && env.NODE_ENV !== 'test'
      ? new Anthropic({
          apiKey: env.ANTHROPIC_API_KEY,
          timeout: env.AI_TIMEOUT_MS,
          maxRetries: 0,
        })
      : null;

  constructor(
    private readonly quota: AiQuotaService,
    private readonly usage: AiUsageRepository,
  ) {}

  async generate<T>(input: AiGenerateInput<T>): Promise<AiGenerateResult<T>> {
    const { date, remaining } = await this.quota.consume(input.userId);
    try {
      const data = this.client
        ? await this.callWithRetry(this.client, input)
        : input.schema.parse(input.mock);
      return { data, remainingAiQuota: remaining };
    } catch (error) {
      this.logger.error(
        `${input.feature} 호출 실패: ${describeError(error).errorMessage}`,
      );
      await this.quota
        .restore(input.userId, date)
        .catch(() => this.logger.error('AI 사용 횟수 복구 실패'));
      throw new AppError(
        ErrorCode.AI_UPSTREAM_ERROR,
        'AI 응답을 가져오지 못했습니다. 다시 시도해 주세요.',
      );
    }
  }

  private async callWithRetry<T>(
    client: Anthropic,
    input: AiGenerateInput<T>,
  ): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.callClaude(client, input);
      } catch (error) {
        if (attempt >= MAX_ATTEMPTS || !describeError(error).canRetry)
          throw error;
      }
    }
  }

  private async callClaude<T>(
    client: Anthropic,
    { userId, feature, system, messages, schema }: AiGenerateInput<T>,
  ): Promise<T> {
    const startedAt = Date.now();
    const log = {
      userId,
      featureType: feature,
      modelName: env.ANTHROPIC_MODEL,
      tokensIn: 0,
      tokensOut: 0,
    };
    try {
      const format = zodOutputFormat(schema);
      const response = await client.messages.create({
        model: env.ANTHROPIC_MODEL,
        max_tokens: 16000,
        system,
        messages,
        output_config: { format },
      });
      log.tokensIn = response.usage.input_tokens;
      log.tokensOut = response.usage.output_tokens;
      if (response.stop_reason !== 'end_turn')
        throw new Error(`stop_reason: ${response.stop_reason}`);
      const block = response.content.find((item) => item.type === 'text');
      if (!block) throw new Error('응답 본문 없음');
      const data = format.parse(block.text);
      await this.saveLog({
        ...log,
        latencyMs: Date.now() - startedAt,
        status: 'SUCCESS',
        httpStatusCode: 200,
      });
      return data;
    } catch (error) {
      const { status, httpStatusCode, errorMessage } = describeError(error);
      await this.saveLog({
        ...log,
        latencyMs: Date.now() - startedAt,
        status,
        httpStatusCode,
        errorMessage,
      });
      throw error;
    }
  }

  private async saveLog(log: Parameters<AiUsageRepository['create']>[0]) {
    await this.usage
      .create(log)
      .catch(() => this.logger.error('AI 사용 기록 저장 실패'));
  }
}
