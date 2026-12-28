import {
  Catch,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';
import { AppError, ErrorCode } from './app-error.js';

// 03_API_CONTRACT 4.5: REST/SSE 스트림 시작 전 에러의 HTTP 상태.
const STATUS: Partial<Record<ErrorCode, number>> = {
  [ErrorCode.VALIDATION_ERROR]: 400,
  [ErrorCode.UNAUTHENTICATED]: 401,
  [ErrorCode.FORBIDDEN]: 403,
  [ErrorCode.AI_CONSENT_REQUIRED]: 403,
  [ErrorCode.APPLICATION_CLOSED]: 403,
  [ErrorCode.NOT_FOUND]: 404,
  [ErrorCode.CONFLICT]: 409,
  [ErrorCode.INVALID_STATE_TRANSITION]: 409,
  [ErrorCode.AI_QUOTA_EXCEEDED]: 429,
  [ErrorCode.AI_UPSTREAM_ERROR]: 502,
};

// AppError는 GraphQL 오류라서 REST 경로에서는 상태 코드로 바꿔 줘야 한다.
@Catch(AppError)
export class RestErrorFilter implements ExceptionFilter {
  catch(error: AppError, host: ArgumentsHost) {
    const code = error.extensions.code as ErrorCode;
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(STATUS[code] ?? 500)
      .json({ code, message: error.message });
  }
}
