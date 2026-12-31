import { useFragment as readFragment } from '@/gql/fragment-masking';
import type { CertificationFieldsFragment } from '@/gql/graphql';
import { CertificationFieldsFragment as CertificationFieldsDoc } from '@/features/certification/fragments';
import { formatDate } from './format';

export type Certification = Omit<
  CertificationFieldsFragment,
  'acquiredAt' | 'expiresAt' | ' $fragmentName'
> & {
  acquiredAt: string | null;
  expiresAt: string | null;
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

/** 01_SPEC 4.2: 오늘 포함 30일 이내를 만료 임박으로 본다. */
const CERTIFICATION_EXPIRING_SOON_DAYS = 30;

export function kstTodayKey(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function certificationExpiryView(
  expiresAt: string | null,
  now = new Date(),
): { daysUntilExpiry: number | null; isExpiringSoon: boolean } {
  if (!expiresAt) {
    return { daysUntilExpiry: null, isExpiringSoon: false };
  }
  const daysUntilExpiry =
    (Date.parse(expiresAt) - Date.parse(kstTodayKey(now))) / 86_400_000;
  return {
    daysUntilExpiry,
    isExpiringSoon:
      daysUntilExpiry >= 0 &&
      daysUntilExpiry <= CERTIFICATION_EXPIRING_SOON_DAYS,
  };
}

export function expiryRemainingLabel(
  certification: Certification,
  now = new Date(),
): {
  text: string;
  emphasize: boolean;
} {
  const { daysUntilExpiry, isExpiringSoon } = certificationExpiryView(
    certification.expiresAt,
    now,
  );
  if (daysUntilExpiry == null) {
    return { text: '—', emphasize: false };
  }
  if (daysUntilExpiry < 0) {
    return { text: '만료됨', emphasize: true };
  }
  if (isExpiringSoon) {
    return {
      text: daysUntilExpiry === 0 ? 'D-Day' : `D-${daysUntilExpiry}`,
      emphasize: true,
    };
  }
  return { text: '—', emphasize: false };
}

export function kstTodayLabel(now = new Date()): string {
  return kstTodayKey(now).slice(5).replace('-', '.');
}
