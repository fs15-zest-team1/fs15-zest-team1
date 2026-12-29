import type { CreateMethod, InterviewPreview } from './types';

export function firstParam(
  value: string | string[] | undefined,
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseMethod(value: string | null): CreateMethod {
  if (value === 'interview' || value === 'github' || value === 'manual') {
    return value;
  }
  return 'manual';
}

export function parseInterviewPreview(value: string | null): InterviewPreview {
  if (value === 'error' || value === 'loading' || value === 'quota') {
    return value;
  }
  return 'default';
}
