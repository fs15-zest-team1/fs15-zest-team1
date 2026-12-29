import type { ExperienceDraft } from './types';

export function isSameSavedDraft(
  current: ExperienceDraft | null,
  saved: ExperienceDraft,
) {
  if (!current) return false;
  if (saved.extractionToken || current.extractionToken) {
    return current.extractionToken === saved.extractionToken;
  }
  return (
    current.sourceType === saved.sourceType &&
    current.title === saved.title &&
    current.situation === saved.situation &&
    current.task === saved.task &&
    current.action === saved.action &&
    current.result === saved.result
  );
}
