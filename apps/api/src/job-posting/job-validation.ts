import {
  JOB_PARSE_MAX_CHARS,
  InterviewContextSnapshotSchema,
} from '@zest/shared';
import { z } from 'zod';
import { AppError, ErrorCode } from '../common/app-error.js';

const text = z
  .string()
  .refine((s) => !s.includes('\0'), '입력에 허용되지 않는 문자가 있습니다.');
const headline = text
  .trim()
  .min(1, '필수 입력 항목입니다.')
  .refine((s) => Array.from(s).length <= 150, '150자 이내로 입력해 주세요.');
export const sourceSchema = text.trim().refine((value) => {
  if (
    !/^https?:\/\//i.test(value) ||
    !URL.canParse(value) ||
    Array.from(value).length > 500
  )
    return false;
  const url = new URL(value);
  return !url.username && !url.password;
}, '500자 이내의 HTTP 또는 HTTPS 주소를 입력해 주세요.');
const items = z.array(text.trim().min(1, '빈 항목은 삭제해 주세요.'));
const posting = InterviewContextSnapshotSchema.shape.jobPosting.extend({
  companyName: headline,
  positionTitle: headline,
  sourceUrl: sourceSchema.nullable(),
  rawContent: text
    .max(JOB_PARSE_MAX_CHARS, '본문을 15,000자 이내로 줄여 주세요.')
    .refine((s) => !!s.trim(), '공고 본문을 입력해 주세요.'),
  requiredSkills: items,
  mainTasks: items,
  qualifications: items,
  preferredQualifications: items,
  deadlineAt: z.date().nullable(),
});
export const createSchema = posting.extend({
  sourceUrl: posting.shape.sourceUrl.default(null),
  deadlineAt: posting.shape.deadlineAt.default(null),
  clientRequestId: z.uuid('등록 요청 식별자를 확인해 주세요.'),
});
export const updateSchema = posting
  .partial()
  .refine(
    (patch) => Object.values(patch).some((value) => value !== undefined),
    '변경할 내용을 입력해 주세요.',
  );
export type PostingData = z.infer<typeof posting>;

export function validate<T>(schema: z.ZodType<T>, value: unknown) {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? 'input');
    fieldErrors[key] ??=
      issue.code === 'invalid_type' ? '입력값을 확인해 주세요.' : issue.message;
  }
  throw new AppError(ErrorCode.VALIDATION_ERROR, '입력값을 확인해 주세요.', {
    fieldErrors,
  });
}
