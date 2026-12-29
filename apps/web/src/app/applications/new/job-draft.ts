import type { ParseJobMutation } from '@/gql/graphql';
import {
  JOB_PARSE_MAX_CHARS,
  InterviewContextSnapshotSchema,
  JobRoleCategorySchema,
} from '@zest/shared';

export const roles = {
  DEV: '개발',
  PM: '기획 · PM',
  DESIGN: '디자인',
  DATA: '데이터',
  QA: 'QA',
  ETC: '기타',
} satisfies Record<(typeof JobRoleCategorySchema.options)[number], string>;

export const sections = {
  requiredSkills: '요구 기술',
  mainTasks: '주요 업무',
  qualifications: '자격 요건',
  preferredQualifications: '우대 사항',
};
export type Section = keyof typeof sections;
export const sectionKeys = Object.keys(sections) as Section[];

// 편집 중인 텍스트는 제출 시점까지 줄바꿈과 빈 항목을 유지한다.
export function emptyDraft(rawContent = '', sourceUrl = '') {
  return {
    rawContent,
    sourceUrl,
    companyName: '',
    positionTitle: '',
    roleCategory: '',
    deadline: '',
    requiredSkills: '',
    mainTasks: '',
    qualifications: '',
    preferredQualifications: '',
  };
}
export type Draft = ReturnType<typeof emptyDraft> & {
  originalDeadline?: { local: string; iso: string };
};

// Date가 2월 30일 같은 입력을 다음 달로 자동 보정해도 원문과 다르면 거절한다.
export function localDeadline(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const [year, month, day, hour, minute] = value.split(/[-T:]/).map(Number);
  const date = new Date(value);
  if (
    year < 1 ||
    date.getFullYear() !== year ||
    date.getMonth() + 1 !== month ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute
  )
    return null;
  return date;
}

export function validate(draft: Draft) {
  const errors: Partial<Record<keyof Draft, string>> = {};
  for (const field of ['companyName', 'positionTitle'] as const) {
    const text = draft[field].trim();
    if (!text) errors[field] = '필수 입력 항목입니다.';
    else if (Array.from(text).length > 150)
      errors[field] = '150자 이내로 입력해 주세요.';
  }
  if (!JobRoleCategorySchema.safeParse(draft.roleCategory).success)
    errors.roleCategory = '직군을 선택해 주세요.';
  if (!draft.rawContent.trim())
    errors.rawContent = '공고 본문을 입력해 주세요.';
  else if (draft.rawContent.length > JOB_PARSE_MAX_CHARS)
    errors.rawContent = '본문을 15,000자 이내로 줄여 주세요.';
  const url = draft.sourceUrl.trim();
  if (
    url &&
    (Array.from(url).length > 500 ||
      !/^https?:\/\//i.test(url) ||
      !URL.canParse(url) ||
      new URL(url).username ||
      new URL(url).password)
  )
    errors.sourceUrl = '500자 이내의 HTTP 또는 HTTPS 주소를 입력해 주세요.';
  if (draft.deadline && !localDeadline(draft.deadline))
    errors.deadline = '마감 일시를 확인해 주세요.';
  return errors;
}

export function reviewedJob(draft: Draft) {
  const deadline = localDeadline(draft.deadline);
  if (draft.deadline && !deadline)
    throw new Error('유효하지 않은 마감 일시입니다.');
  const arrays = Object.fromEntries(
    sectionKeys.map((key) => [
      key,
      draft[key]
        .split('\n')
        .map((item) => item.trim())
        .filter(Boolean),
    ]),
  );
  const job = InterviewContextSnapshotSchema.shape.jobPosting.parse({
    companyName: draft.companyName.trim(),
    positionTitle: draft.positionTitle.trim(),
    roleCategory: draft.roleCategory,
    ...arrays,
  });
  return {
    ...job,
    rawContent: draft.rawContent,
    sourceUrl: draft.sourceUrl.trim() || null,
    // datetime-local omits seconds and cannot distinguish a repeated DST hour.
    deadlineAt:
      draft.originalDeadline?.local === draft.deadline
        ? draft.originalDeadline.iso
        : (deadline?.toISOString() ?? null),
  };
}

export function toDraft(
  job: ParseJobMutation['parseJobPosting']['draft'],
  rawContent: string,
  sourceUrl?: string | null,
): Draft {
  const draft: Draft = emptyDraft(rawContent, sourceUrl ?? '');
  draft.companyName = job.companyName;
  draft.positionTitle = job.positionTitle;
  draft.roleCategory = job.roleCategory;
  for (const key of sectionKeys) draft[key] = job[key].join('\n');
  if (typeof job.deadlineAt === 'string') {
    const date = new Date(job.deadlineAt);
    if (Number.isFinite(date.getTime())) {
      draft.deadline = new Date(
        date.getTime() - date.getTimezoneOffset() * 60000,
      )
        .toISOString()
        .slice(0, 16);
      draft.originalDeadline = { local: draft.deadline, iso: job.deadlineAt };
    }
  }
  return draft;
}
