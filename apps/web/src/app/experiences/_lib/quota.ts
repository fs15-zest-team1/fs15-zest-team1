import { ClientError } from 'graphql-request';

const FALLBACK =
  '입력한 내용은 유지했어요. 직접 작성으로 이어서 등록할 수 있어요.';

export function quotaExceededMessage(error: unknown, fallback = FALLBACK) {
  if (!(error instanceof ClientError)) return fallback;
  const reason = error.response.errors?.[0];
  if (reason?.extensions?.code !== 'AI_QUOTA_EXCEEDED') return fallback;

  const limit = reason.extensions.quotaLimit;
  const used = reason.extensions.quotaUsed;
  const resetAt = reason.extensions.quotaResetAt;
  const count =
    typeof limit === 'number' && typeof used === 'number'
      ? `오늘 ${used}/${limit}회를 사용했어요.`
      : '오늘 사용 가능한 횟수를 모두 사용했어요.';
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
  return `${count} ${reset} 이후 다시 이용하거나 지금 직접 작성해 주세요.`;
}
