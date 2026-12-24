const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

const seoulDateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Seoul',
  calendar: 'gregory',
  numberingSystem: 'latn',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  era: 'short',
});

/** The caller supplies the final date pair after merging any update. */
export function isValidApplicationScheduleDates(
  scheduledAt: Date | null,
  endsAt: Date | null,
): boolean {
  if (scheduledAt === null) {
    return endsAt === null;
  }

  const startTime = scheduledAt.getTime();
  return (
    Number.isFinite(startTime) &&
    (endsAt === null || startTime <= endsAt.getTime())
  );
}

function getSeoulCalendarDay(date: Date): number {
  const parts = seoulDateFormatter.formatToParts(date);
  const year = Number(parts.find((part) => part.type === 'year')?.value);
  const month = Number(parts.find((part) => part.type === 'month')?.value);
  const day = Number(parts.find((part) => part.type === 'day')?.value);
  const era = parts.find((part) => part.type === 'era')?.value;

  // Represent the KST calendar date at UTC midnight for calendar-day arithmetic.
  const calendarDate = new Date(0);
  calendarDate.setUTCFullYear(era === 'BC' ? 1 - year : year, month - 1, day);
  return calendarDate.getTime() / MILLISECONDS_PER_DAY;
}

/** The first instant of the KST calendar day that contains referenceAt. */
export function startOfSeoulDay(referenceAt: Date): Date {
  // Korea has kept UTC+9 without daylight saving since 1988.
  const offset = 9 * 60 * 60 * 1000;
  return new Date(
    getSeoulCalendarDay(referenceAt) * MILLISECONDS_PER_DAY - offset,
  );
}

/**
 * Returns null for an undecided schedule without validating referenceAt.
 * @throws {RangeError} If either date needed for the calculation is invalid.
 */
export function calculateApplicationScheduleDDay(
  scheduledAt: Date | null,
  referenceAt: Date,
): number | null {
  if (scheduledAt === null) {
    return null;
  }

  if (!Number.isFinite(scheduledAt.getTime())) {
    throw new RangeError('scheduledAt must be a valid Date');
  }

  if (!Number.isFinite(referenceAt.getTime())) {
    throw new RangeError('referenceAt must be a valid Date');
  }

  return getSeoulCalendarDay(scheduledAt) - getSeoulCalendarDay(referenceAt);
}
