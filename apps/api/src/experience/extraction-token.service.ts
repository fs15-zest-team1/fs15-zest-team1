import { createHmac } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ExperienceSourceMetadataSchema,
  type ExperienceSourceMetadata,
} from '@zest/shared';
import { z } from 'zod';
import { AppError, ErrorCode } from '../common/app-error.js';
import { env } from '../env.js';
import type { ExperienceSourceType } from './experience.model.js';

const extractionTokenSecret = () =>
  createHmac('sha256', env.JWT_ACCESS_SECRET)
    .update('zest:extraction-token')
    .digest();

const ExtractionTokenPayloadSchema = z.object({
  sub: z.string().uuid(),
  sourceType: z.enum(['INTERVIEW_CHAT', 'GITHUB', 'PORTFOLIO_TEXT']),
  sourceUrl: z.string().nullable(),
  sourceMetadata: ExperienceSourceMetadataSchema.nullable(),
});

export type ExtractionTokenPayload = z.infer<
  typeof ExtractionTokenPayloadSchema
>;

@Injectable()
export class ExtractionTokenService {
  constructor(private readonly jwt: JwtService) {}

  signInterviewChat(userId: string): string {
    return this.jwt.sign(
      {
        sub: userId,
        sourceType: 'INTERVIEW_CHAT',
        sourceUrl: null,
        sourceMetadata: null,
      } satisfies ExtractionTokenPayload,
      { expiresIn: '1h', secret: extractionTokenSecret() },
    );
  }

  signGithub(
    userId: string,
    sourceUrl: string,
    sourceMetadata: ExperienceSourceMetadata,
  ): string {
    return this.jwt.sign(
      {
        sub: userId,
        sourceType: 'GITHUB',
        sourceUrl,
        sourceMetadata,
      } satisfies ExtractionTokenPayload,
      { expiresIn: '1h', secret: extractionTokenSecret() },
    );
  }

  verify(token: string, userId: string): ExtractionTokenPayload {
    try {
      const payload = ExtractionTokenPayloadSchema.parse(
        this.jwt.verify(token, { secret: extractionTokenSecret() }),
      );
      if (payload.sub !== userId) {
        throw new Error('sub mismatch');
      }
      return payload;
    } catch {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        '추출 토큰이 올바르지 않습니다.',
      );
    }
  }

  assertSourceType(
    payload: ExtractionTokenPayload,
    allowed: ExperienceSourceType,
  ) {
    if (payload.sourceType !== allowed) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        '추출 토큰이 올바르지 않습니다.',
      );
    }
  }
}
