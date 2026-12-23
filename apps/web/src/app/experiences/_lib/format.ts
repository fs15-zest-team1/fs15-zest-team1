import type { Experience, ExperienceSourceType, ProjectKind } from './types';

export const SOURCE_LABEL: Record<ExperienceSourceType, string> = {
  MANUAL: '직접 작성',
  INTERVIEW_CHAT: 'AI STAR 인터뷰',
  GITHUB: 'GitHub 추출',
};

export const PROJECT_KIND_LABEL: Record<ProjectKind, string> = {
  team: '팀 프로젝트',
  personal: '개인 프로젝트',
};

export function formatDate(value: string | null): string {
  if (!value) return '';
  return value.replaceAll('-', '.');
}

export function parseDateInput(value: string): string | null {
  const normalized = value.trim().replaceAll('.', '-');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return null;
  return normalized;
}

export function sourceSummary(
  experience: Pick<Experience, 'projectKind' | 'sourceType'>,
): string {
  return `${PROJECT_KIND_LABEL[experience.projectKind]} · ${SOURCE_LABEL[experience.sourceType]}`;
}

export function starSummary(
  experience: Pick<Experience, 'listSummary' | 'situation' | 'result'>,
): string {
  return (
    experience.listSummary || `${experience.situation}\n${experience.result}`
  );
}

export function parseSkills(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function isInternalPath(value: string | null): value is string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return false;
  if (value.includes('\\') || /[\u0000-\u001f]/.test(value)) return false;
  try {
    return (
      new URL(value, 'http://internal.invalid').origin ===
      'http://internal.invalid'
    );
  } catch {
    return false;
  }
}

export function buildNewExperienceHref(
  current: { toString(): string },
  patch: Record<string, string | null | undefined> = {},
): string {
  const params = new URLSearchParams(current.toString());
  for (const [key, value] of Object.entries(patch)) {
    if (value == null || value === '') params.delete(key);
    else params.set(key, value);
  }
  const query = params.toString();
  return query ? `/experiences/new?${query}` : '/experiences/new';
}
