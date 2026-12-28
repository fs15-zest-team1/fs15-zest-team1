import type { ExperienceDraft, ExperienceFormErrors } from './types';

export function validateExperienceDraft(
  draft: ExperienceDraft,
): ExperienceFormErrors {
  const errors: ExperienceFormErrors = {};

  if (!draft.title.trim()) {
    errors.title = '경험 제목을 입력해 주세요.';
  }
  if (!draft.situation.trim()) {
    errors.situation = '필수 내용을 입력해 주세요.';
  }
  if (!draft.task.trim()) {
    errors.task = '필수 내용을 입력해 주세요.';
  }
  if (!draft.action.trim()) {
    errors.action = '필수 내용을 입력해 주세요.';
  }
  if (!draft.result.trim()) {
    errors.result = '필수 내용을 입력해 주세요.';
  }
  if (
    !draft.isOngoing &&
    draft.periodStart &&
    draft.periodEnd &&
    draft.periodStart > draft.periodEnd
  ) {
    errors.periodEnd = '종료일은 시작일 이후여야 해요.';
  }

  return errors;
}

export function hasFormErrors(errors: ExperienceFormErrors): boolean {
  return Object.values(errors).some(Boolean);
}

export function pickFormErrors(
  details: Record<string, string>,
): ExperienceFormErrors {
  const errors: ExperienceFormErrors = {};
  if (details.title) errors.title = details.title;
  if (details.periodEnd) errors.periodEnd = details.periodEnd;
  if (details.situation) errors.situation = details.situation;
  if (details.task) errors.task = details.task;
  if (details.action) errors.action = details.action;
  if (details.result) errors.result = details.result;
  return errors;
}
