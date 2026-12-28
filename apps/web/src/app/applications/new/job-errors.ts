import { ClientError } from 'graphql-request';

export function jobError(error: unknown, fallback: string) {
  const reason =
    error instanceof ClientError ? error.response.errors?.[0] : undefined;
  const code = reason?.extensions?.code;
  const fieldErrors = reason?.extensions?.fieldErrors as
    Record<string, string> | undefined;
  const id = reason?.extensions?.existingId;
  return {
    code,
    existingId: typeof id === 'string' ? id : undefined,
    fieldErrors,
    message:
      code && code !== 'INTERNAL_SERVER_ERROR'
        ? (reason?.message ?? fallback)
        : fallback,
  };
}
