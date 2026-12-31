import { z } from 'zod';
import { InterviewContextSnapshotSchema } from '@zest/shared';
import type { externalJobPostings } from '@/db/schema/index.js';
import { validate } from './job-validation.js';

const sections = InterviewContextSnapshotSchema.shape.jobPosting.pick({
  requiredSkills: true,
  mainTasks: true,
  qualifications: true,
  preferredQualifications: true,
});

const required = z.string().regex(/\S/u, '공백이 아닌 내용이 필요합니다.');
const headline = required.refine(
  (text) => Array.from(text).length <= 150,
  '150자 이내여야 합니다.',
);
const posting = z.object({
  companyName: headline,
  title: headline,
  roleCategory:
    InterviewContextSnapshotSchema.shape.jobPosting.shape.roleCategory,
  summaryText: required,
  originalUrl: z
    .string()
    .refine((url) => Array.from(url).length <= 500, '500자 이내여야 합니다.')
    .nullable(),
});

// Older seeds may lack individual arrays. A malformed value is not an omitted field.
const legacy = sections.partial().transform((data) => ({
  requiredSkills: data.requiredSkills ?? [],
  mainTasks: data.mainTasks ?? [],
  qualifications: data.qualifications ?? [],
  preferredQualifications: data.preferredQualifications ?? [],
}));
export const seedSections = sections.refine(
  (data) =>
    Object.values(data).some((items) => items.some((item) => item.trim())),
  '공고 본문을 근거로 기술이나 업무, 요건을 작성해 주세요.',
);

type Source = Pick<
  typeof externalJobPostings.$inferSelect,
  | 'companyName'
  | 'title'
  | 'roleCategory'
  | 'summaryText'
  | 'originalUrl'
  | 'deadlineAt'
  | 'rawPayload'
>;

export function importFields(source: Source) {
  const fields = validate(posting, source);
  const details = validate(legacy, source.rawPayload ?? {});
  return {
    companyName: fields.companyName,
    positionTitle: fields.title,
    roleCategory: fields.roleCategory,
    rawContent: fields.summaryText,
    sourceUrl: fields.originalUrl,
    deadlineAt: source.deadlineAt,
    ...details,
  };
}
