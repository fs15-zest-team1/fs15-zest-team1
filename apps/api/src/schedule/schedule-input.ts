import { z } from 'zod';
import { AppError, ErrorCode } from '../common/app-error.js';
import { SCHEDULE_TYPES } from './schedule-type.js';

// Keeps the value inside what both ISO-8601 and timestamptz represent.
const instant = z
  .date()
  .min(new Date('0001-01-01T00:00:00Z'), '지원하지 않는 일시입니다.')
  .max(new Date('9999-12-31T23:59:59.999Z'), '지원하지 않는 일시입니다.')
  .nullable()
  .optional();

// Lengths follow the column sizes in 02_ERD.md 3.3. PostgreSQL rejects NUL.
const text = z
  .string()
  .refine((value) => !value.includes('\u0000'), '사용할 수 없는 문자입니다.');

const fields = {
  scheduleType: z.enum(SCHEDULE_TYPES, '일정 유형을 선택해 주세요.'),
  title: z
    .string('제목을 입력해 주세요.')
    .trim()
    .min(1, '제목을 입력해 주세요.')
    .pipe(
      text.refine(
        (value) => Array.from(value).length <= 150,
        '150자 이하로 입력해 주세요.',
      ),
    ),
  scheduledAt: instant,
  endsAt: instant,
  locationOrLink: text
    .refine(
      (value) => Array.from(value).length <= 500,
      '500자 이하로 입력해 주세요.',
    )
    .nullable()
    .optional(),
  memo: text.nullable().optional(),
};

export const createScheduleSchema = z.object(fields);

export const updateScheduleSchema = z
  .object({
    ...fields,
    isCompleted: z.boolean('완료 여부를 선택해 주세요.'),
  })
  .partial();

export function scheduleValidationError(
  fieldErrors: Record<string, string>,
  message = '입력값을 확인해 주세요.',
): AppError {
  return new AppError(ErrorCode.VALIDATION_ERROR, message, { fieldErrors });
}

export function parseScheduleInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw scheduleValidationError(
    Object.fromEntries(
      result.error.issues.map((issue) => [
        String(issue.path[0]),
        issue.message,
      ]),
    ),
  );
}
