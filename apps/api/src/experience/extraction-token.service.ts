import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ExperienceSourceMetadataSchema } from '@zest/shared';
import { z } from 'zod';
import { AppError, ErrorCode } from '../common/app-error.js';
import type { ExperienceSourceType } from './experience.model.js';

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
      { expiresIn: '1h' },
    );
  }

  verify(token: string, userId: string): ExtractionTokenPayload {
    try {
      const payload = ExtractionTokenPayloadSchema.parse(
        this.jwt.verify(token),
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
