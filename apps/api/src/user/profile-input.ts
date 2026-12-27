import { JobRoleCategorySchema } from '@zest/shared';
import { z } from 'zod';

export const updateProfileSchema = z.object({
  nickname: z
    .string('닉네임을 입력해 주세요.')
    .trim()
    .min(1, '닉네임을 입력해 주세요.')
    .refine(
      (value) => Array.from(value).length <= 50,
      '50자 이하로 입력해 주세요.',
    )
    .refine((value) => !value.includes('\u0000'), '사용할 수 없는 문자입니다.')
    .optional(),
  preferredCategory: z
    .enum(JobRoleCategorySchema.enum, '희망 직군을 선택해 주세요.')
    .optional(),
  githubUsername: z
    .string()
    .trim()
    .max(39, 'GitHub 사용자 ID는 39자 이하로 입력해 주세요.')
    .regex(
      /^(?:[a-z\d](?:-?[a-z\d]){0,38})?$/i,
      'GitHub 사용자 ID를 확인해 주세요.',
    )
    .nullable()
    .transform((value) => value || null)
    .optional(),
});
