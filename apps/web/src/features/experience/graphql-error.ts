import { ClientError } from 'graphql-request';

const FAILURE = '저장하지 못했어요. 잠시 후 다시 시도해 주세요.';

export function errorCode(error: unknown) {
  if (!(error instanceof ClientError)) return undefined;
  return error.response.errors?.[0]?.extensions?.code;
}

export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ClientError)) return {};
  const details = error.response.errors?.[0]?.extensions?.fieldErrors;
  if (!details || typeof details !== 'object') return {};
  return details as Record<string, string>;
}

/** 서버가 사유를 알려 준 오류는 그대로 보여 주고, 나머지는 공통 문구를 쓴다. */
export function failureMessage(error: unknown, fallback = FAILURE) {
  const code = errorCode(error);
  if (
    !(error instanceof ClientError) ||
    !code ||
    code === 'INTERNAL_SERVER_ERROR'
  ) {
    return fallback;
  }
  const reason = error.response.errors?.[0];
  const details = Object.values(fieldErrors(error));
  return details.length > 0
    ? [...new Set(details)].join(' ')
    : (reason?.message ?? fallback);
}
