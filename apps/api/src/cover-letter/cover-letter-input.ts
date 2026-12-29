import { z } from 'zod';
import { AppError, ErrorCode } from '../common/app-error.js';

// PostgreSQL text columns reject NUL.
const text = z
  .string('내용을 입력해 주세요.')
  .refine((value) => !value.includes('\u0000'), '사용할 수 없는 문자입니다.');

const fields = {
  questionText: text.trim().min(1, '문항을 입력해 주세요.'),
  questionOrder: z
    .int('문항 순서를 확인해 주세요.')
    .min(1, '문항 순서는 1 이상이어야 합니다.'),
  charLimit: z
    .int('목표 글자 수를 입력해 주세요.')
    .min(1, '목표 글자 수는 1 이상이어야 합니다.'),
  includeSpaces: z.boolean('공백 포함 여부를 선택해 주세요.'),
};

export const createCoverLetterSchema = z.object({
  ...fields,
  questionOrder: fields.questionOrder.nullish(),
});

// Text over charLimit is only a warning on screen, so it is accepted here.
export const updateCoverLetterSchema = z
  .object({
    ...fields,
    content: text,
    isAiDraft: z.boolean('AI 초안 여부를 확인해 주세요.'),
  })
  .partial();

export function parseCoverLetterInput<T>(
  schema: z.ZodType<T>,
  input: unknown,
): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw new AppError(ErrorCode.VALIDATION_ERROR, '입력값을 확인해 주세요.', {
    fieldErrors: Object.fromEntries(
      result.error.issues.map((issue) => [
        String(issue.path[0]),
        issue.message,
      ]),
    ),
  });
}
