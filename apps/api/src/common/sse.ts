import type { ServerResponse } from 'node:http';
import {
  Catch,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';
import { AppError, ErrorCode } from './app-error.js';

export type SseSend = (event: string, data: unknown) => void;

const logger = new Logger('Sse');

// Errors before the stream opens are plain HTTP responses (03_API_CONTRACT 4.5).
const HTTP_STATUS: Partial<Record<ErrorCode, number>> = {
  [ErrorCode.VALIDATION_ERROR]: 400,
  [ErrorCode.UNAUTHENTICATED]: 401,
  [ErrorCode.FORBIDDEN]: 403,
  [ErrorCode.AI_CONSENT_REQUIRED]: 403,
  [ErrorCode.APPLICATION_CLOSED]: 403,
  [ErrorCode.NOT_FOUND]: 404,
  [ErrorCode.CONFLICT]: 409,
  [ErrorCode.AI_QUOTA_EXCEEDED]: 429,
  [ErrorCode.AI_UPSTREAM_ERROR]: 502,
};

@Catch(AppError)
export class SseExceptionFilter implements ExceptionFilter {
  catch(error: AppError, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (res.headersSent) {
      res.end();
      return;
    }
    const code = error.extensions.code as ErrorCode;
    res
      .status(HTTP_STATUS[code] ?? 500)
      .json({ ...error.extensions, code, message: error.message });
  }
}

// Run every check (guards, locks, quota) before calling this: once headers are
// sent, failures can only be reported as an `error` event.
export async function runSse(
  res: ServerResponse,
  run: (send: SseSend, signal: AbortSignal) => Promise<void>,
): Promise<void> {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.flushHeaders();

  const controller = new AbortController();
  // 'close' does not fire again if the client left during the earlier checks.
  if (res.destroyed) controller.abort();
  // Not req 'close': on current Node it fires as soon as the body is read.
  res.on('close', () => {
    if (!res.writableEnded) controller.abort();
  });
  const send: SseSend = (event, data) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    await run(send, controller.signal);
  } catch (error) {
    if (!controller.signal.aborted) send('error', toErrorBody(error));
  } finally {
    res.end();
  }
}

function toErrorBody(error: unknown) {
  if (error instanceof AppError) {
    return { code: error.extensions.code, message: error.message };
  }
  logger.error(error);
  return {
    code: ErrorCode.INTERNAL,
    message: '응답을 만드는 중 오류가 발생했습니다. 다시 시도해 주세요.',
  };
}
