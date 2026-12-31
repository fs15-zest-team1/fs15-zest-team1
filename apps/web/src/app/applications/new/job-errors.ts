import { ClientError } from 'graphql-request';

function quotaMessage(limit: unknown, used: unknown, resetAt: unknown) {
  const count =
    typeof limit === 'number' && typeof used === 'number'
      ? ` (오늘 ${used}/${limit}회 사용)`
      : '';
  const date = typeof resetAt === 'string' ? new Date(resetAt) : null;
  const reset =
    date && Number.isFinite(date.getTime())
      ? date.toLocaleString('ko-KR', {
          timeZone: 'Asia/Seoul',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
        }) + ' (한국 시간)'
      : '다음 초기화';
  return `일일 AI 사용 한도에 도달했어요.${count} ${reset} 이후 다시 분석하거나 지금 직접 입력해 주세요.`;
}

export function jobError(error: unknown, fallback: string) {
  const reason =
    error instanceof ClientError ? error.response.errors?.[0] : undefined;
  const code = reason?.extensions?.code;
  const fieldErrors = reason?.extensions?.fieldErrors as
    Record<string, string> | undefined;
  const id = reason?.extensions?.existingId;
  const resetAt = reason?.extensions?.quotaResetAt;
  const resetTime = typeof resetAt === 'string' ? Date.parse(resetAt) : NaN;
  return {
    code,
    quotaResetAt: Number.isFinite(resetTime) ? resetTime : undefined,
    existingId: typeof id === 'string' ? id : undefined,
    fieldErrors,
    message:
      code === 'AI_QUOTA_EXCEEDED'
        ? quotaMessage(
            reason?.extensions?.quotaLimit,
            reason?.extensions?.quotaUsed,
            reason?.extensions?.quotaResetAt,
          )
        : code && code !== 'INTERNAL_SERVER_ERROR'
          ? (reason?.message ?? fallback)
          : fallback,
  };
}
