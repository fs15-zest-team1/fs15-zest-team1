import type { z } from 'zod';

export type AiFeature =
  | 'STAR_CHAT'
  | 'GITHUB_STAR'
  | 'PORTFOLIO_STAR'
  | 'TAGGING'
  | 'JOB_PARSE'
  | 'GAP_MATCH'
  | 'DRAFT'
  | 'FACT_CHECK'
  | 'MOCK_INTERVIEW_TURN'
  | 'MOCK_INTERVIEW_REPORT';

export type AiMessage = {
  role: 'user' | 'assistant';
  content: string;
};

export type AiGenerateInput<T> = {
  userId: string;
  feature: AiFeature;
  system: string;
  messages: AiMessage[];
  schema: z.ZodType<T>;
  mock: T;
};

export type AiGenerateResult<T> = {
  data: T;
  remainingAiQuota: number;
};

export type AiStreamInput = {
  userId: string;
  feature: AiFeature;
  system: string;
  messages: AiMessage[];
  mock: string;
};

export type AiStreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; text: string; remainingAiQuota: number };

export type AiStreamStart = (
  signal: AbortSignal,
) => AsyncGenerator<AiStreamEvent>;
