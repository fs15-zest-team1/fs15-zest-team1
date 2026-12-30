import { useFragment as readFragment } from '@/gql/fragment-masking';
import type { CertificationFieldsFragment } from '@/gql/graphql';
import { CertificationFieldsFragment as CertificationFieldsDoc } from '@/features/certification/fragments';
import { formatDate } from './format';

export type Certification = {
  id: string;
  name: string;
  issuer: string | null;
  scoreOrGrade: string | null;
  acquiredAt: string | null;
  expiresAt: string | null;
  daysUntilExpiry: number | null;
  isExpiringSoon: boolean;
};

export type CertificationDraft = {
  name: string;
  issuer: string;
  scoreOrGrade: string;
  acquiredAt: string | null;
  expiresAt: string | null;
};

export const EMPTY_CERTIFICATION_DRAFT: CertificationDraft = {
  name: '',
  issuer: '',
  scoreOrGrade: '',
  acquiredAt: null,
  expiresAt: null,
};

function asDate(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

export function readCertification(value: {
  ' $fragmentRefs'?: {
    CertificationFieldsFragment: CertificationFieldsFragment;
  };
}): Certification {
  const fields = readFragment(CertificationFieldsDoc, value);
  return {
    id: fields.id,
    name: fields.name,
    issuer: fields.issuer,
    scoreOrGrade: fields.scoreOrGrade,
    acquiredAt: asDate(fields.acquiredAt),
    expiresAt: asDate(fields.expiresAt),
    daysUntilExpiry: fields.daysUntilExpiry,
    isExpiringSoon: fields.isExpiringSoon,
  };
}

export function certificationToDraft(
  certification: Certification,
): CertificationDraft {
  return {
    name: certification.name,
    issuer: certification.issuer ?? '',
    scoreOrGrade: certification.scoreOrGrade ?? '',
    acquiredAt: certification.acquiredAt,
    expiresAt: certification.expiresAt,
  };
}

export function draftToCertificationInput(draft: CertificationDraft) {
  return {
    name: draft.name,
    issuer: draft.issuer.trim() || null,
    scoreOrGrade: draft.scoreOrGrade.trim() || null,
    acquiredAt: draft.acquiredAt,
    expiresAt: draft.expiresAt,
  };
}

export function expiryDateLabel(certification: Certification): string {
  if (!certification.expiresAt) return '만료일 없음';
  return formatDate(certification.expiresAt);
}

export function expiryRemainingLabel(certification: Certification): {
  text: string;
  emphasize: boolean;
} {
  if (certification.daysUntilExpiry == null) {
    return { text: '—', emphasize: false };
  }
  if (certification.daysUntilExpiry < 0) {
    return { text: '만료됨', emphasize: true };
  }
  if (certification.isExpiringSoon) {
    return {
      text:
        certification.daysUntilExpiry === 0
          ? 'D-Day'
          : `D-${certification.daysUntilExpiry}`,
      emphasize: true,
    };
  }
  return { text: '—', emphasize: false };
}

export function kstTodayLabel(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const month = parts.find((part) => part.type === 'month')?.value ?? '';
  const day = parts.find((part) => part.type === 'day')?.value ?? '';
  return `${month}.${day}`;
}
