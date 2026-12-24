import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { Injectable, Logger } from '@nestjs/common';
import { env } from '../../env.js';
import { AppError, ErrorCode } from '../app-error.js';
import type { AiGenerateInput, AiGenerateResult } from './ai.types.js';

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

  async generate<T>(input: AiGenerateInput<T>): Promise<AiGenerateResult<T>> {
    try {
      const data = this.client
        ? await this.callClaude(this.client, input)
        : input.schema.parse(input.mock);
      return { data, remainingAiQuota: 30 };
    } catch (error) {
      const reason = error instanceof Error ? error.name : 'UnknownError';
      this.logger.error(`${input.feature} 호출 실패: ${reason}`);
      throw new AppError(
        ErrorCode.AI_UPSTREAM_ERROR,
        'AI 응답을 가져오지 못했습니다. 다시 시도해 주세요.',
      );
    }
  }

  private async callClaude<T>(
    client: Anthropic,
    { system, messages, schema }: AiGenerateInput<T>,
  ): Promise<T> {
    const response = await client.messages.parse({
      model: env.ANTHROPIC_MODEL,
      max_tokens: 16000,
      system,
      messages,
      output_config: { format: zodOutputFormat(schema) },
    });
    if (response.stop_reason !== 'end_turn')
      throw new Error(`stop_reason: ${response.stop_reason}`);
    if (response.parsed_output === null) throw new Error('parsed_output 없음');
    return response.parsed_output;
  }
}
