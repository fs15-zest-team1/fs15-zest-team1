import { calculateApplicationScheduleDDay } from '@/application/application-schedule-date.js';

/** 01_SPEC 4.2: 오늘 포함 30일 이내를 만료 임박으로 본다. */
export const CERTIFICATION_EXPIRING_SOON_DAYS = 30;

function calendarDateToUtcMidnight(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

export function certificationExpiry(
  expiresAt: string | null,
  referenceAt: Date,
): { daysUntilExpiry: number | null; isExpiringSoon: boolean } {
  if (expiresAt == null) {
    return { daysUntilExpiry: null, isExpiringSoon: false };
  }

  const daysUntilExpiry = calculateApplicationScheduleDDay(
    calendarDateToUtcMidnight(expiresAt),
    referenceAt,
  );
  return {
    daysUntilExpiry,
    isExpiringSoon:
      daysUntilExpiry != null &&
      daysUntilExpiry >= 0 &&
      daysUntilExpiry <= CERTIFICATION_EXPIRING_SOON_DAYS,
  };
}
