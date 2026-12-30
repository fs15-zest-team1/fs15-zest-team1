import Anthropic, {
  APIConnectionTimeoutError,
  APIError,
} from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { Injectable, Logger } from '@nestjs/common';
import { env } from '@/env.js';
import { AppError, ErrorCode } from '@/common/app-error.js';
import { UserRepository } from '@/user/user.repository.js';
import { assertAiConsent } from '@/user/user.service.js';
import { AiQuotaService } from './ai-quota.service.js';
import { AiUsageRepository } from './ai-usage.repository.js';
import type {
  AiGenerateInput,
  AiGenerateResult,
  AiStreamEvent,
  AiStreamInput,
  AiStreamStart,
} from './ai.types.js';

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
    private readonly users: UserRepository,
  ) {}

  async generate<T>(input: AiGenerateInput<T>): Promise<AiGenerateResult<T>> {
    assertAiConsent(await this.users.findActiveById(input.userId));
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

  async stream(input: AiStreamInput): Promise<AiStreamStart> {
    assertAiConsent(await this.users.findActiveById(input.userId));
    const { date, remaining } = await this.quota.consume(input.userId);
    return (signal) => this.runStream(input, signal, date, remaining);
  }

  private async *runStream(
    input: AiStreamInput,
    signal: AbortSignal,
    date: string,
    remaining: number,
  ): AsyncGenerator<AiStreamEvent> {
    try {
      let text = '';
      const deltas = this.client
        ? this.streamClaude(this.client, input, signal)
        : [input.mock];
      for await (const delta of deltas) {
        text += delta;
        yield { type: 'delta', text: delta };
      }
      if (signal.aborted) return;
      yield { type: 'done', text, remainingAiQuota: remaining };
    } catch (error) {
      this.logger.error(
        `${input.feature} 스트리밍 실패: ${describeError(error).errorMessage}`,
      );
      await this.quota
        .restore(input.userId, date)
        .catch(() => this.logger.error('AI 사용 횟수 복구 실패'));
      throw new AppError(
        ErrorCode.AI_UPSTREAM_ERROR,
        'AI 응답이 중단되었습니다. 다시 시도해 주세요.',
      );
    }
  }

  private async *streamClaude(
    client: Anthropic,
    { userId, feature, system, messages }: AiStreamInput,
    signal: AbortSignal,
  ): AsyncGenerator<string> {
    const startedAt = Date.now();
    const timeout = AbortSignal.timeout(env.AI_TIMEOUT_MS);
    let tokensIn = 0;
    let tokensOut = 0;
    let stopReason: string | null = null;
    let result: Pick<
      Parameters<AiUsageRepository['create']>[0],
      'status' | 'httpStatusCode' | 'errorMessage'
    > = { status: 'ERROR', errorMessage: '사용자 중단' };
    try {
      const events = await client.messages.create(
        {
          model: env.ANTHROPIC_MODEL,
          max_tokens: 16000,
          system,
          messages,
          stream: true,
        },
        { signal: AbortSignal.any([signal, timeout]) },
      );
      for await (const event of events) {
        if (event.type === 'message_start') {
          tokensIn = event.message.usage.input_tokens;
          tokensOut = event.message.usage.output_tokens;
        }
        if (event.type === 'message_delta') {
          tokensOut = event.usage.output_tokens;
          stopReason = event.delta.stop_reason;
        }
        if (
          event.type === 'content_block_delta' &&
          event.delta.type === 'text_delta'
        )
          yield event.delta.text;
      }
      signal.throwIfAborted();
      if (stopReason !== 'end_turn')
        throw new Error(`stop_reason: ${stopReason}`);
      result = { status: 'SUCCESS', httpStatusCode: 200 };
    } catch (error) {
      if (signal.aborted) return;
      const { status, httpStatusCode, errorMessage } = describeError(error);
      result = timeout.aborted
        ? { status: 'TIMEOUT', errorMessage: 'StreamTimeout' }
        : { status, httpStatusCode, errorMessage };
      throw error;
    } finally {
      await this.saveLog({
        userId,
        featureType: feature,
        modelName: env.ANTHROPIC_MODEL,
        tokensIn,
        tokensOut,
        latencyMs: Date.now() - startedAt,
        ...result,
      });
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
