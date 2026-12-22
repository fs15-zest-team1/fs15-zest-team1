import { describe, expect, it } from 'vitest';
import {
  calculateApplicationScheduleDDay,
  isValidApplicationScheduleDates,
} from './application-schedule-date.js';

describe('application schedule date validation', () => {
  const start = new Date('2026-12-22T10:00:00+09:00');
  const earlier = new Date('2026-12-22T00:59:59.999Z');
  const later = new Date('2026-12-22T01:00:00.001Z');
  const sameInstant = new Date('2026-12-21T20:00:00-05:00');
  const invalidDate = new Date(NaN);

  it.each([
    { name: 'undecided', scheduledAt: null, endsAt: null, valid: true },
    { name: 'start only', scheduledAt: start, endsAt: null, valid: true },
    { name: 'end only', scheduledAt: null, endsAt: later, valid: false },
    { name: 'forward period', scheduledAt: start, endsAt: later, valid: true },
    {
      name: 'reversed period',
      scheduledAt: start,
      endsAt: earlier,
      valid: false,
    },
    { name: 'equal dates', scheduledAt: start, endsAt: start, valid: true },
    {
      name: 'equal instants with different offsets',
      scheduledAt: start,
      endsAt: sameInstant,
      valid: true,
    },
    {
      name: 'invalid start only',
      scheduledAt: invalidDate,
      endsAt: null,
      valid: false,
    },
    {
      name: 'invalid end',
      scheduledAt: start,
      endsAt: invalidDate,
      valid: false,
    },
    {
      name: 'invalid start',
      scheduledAt: invalidDate,
      endsAt: later,
      valid: false,
    },
  ])('validates $name', ({ scheduledAt, endsAt, valid }) => {
    expect(isValidApplicationScheduleDates(scheduledAt, endsAt)).toBe(valid);
  });

  it('validates the final date pair after retaining or clearing existing dates', () => {
    const existing = { scheduledAt: start, endsAt: later };

    const clearedStart = { ...existing, scheduledAt: null };
    expect(
      isValidApplicationScheduleDates(
        clearedStart.scheduledAt,
        clearedStart.endsAt,
      ),
    ).toBe(false);

    const clearedBoth = { ...clearedStart, endsAt: null };
    expect(
      isValidApplicationScheduleDates(
        clearedBoth.scheduledAt,
        clearedBoth.endsAt,
      ),
    ).toBe(true);

    const movedStart = {
      ...existing,
      scheduledAt: new Date('2026-12-22T02:00:00Z'),
    };
    expect(
      isValidApplicationScheduleDates(
        movedStart.scheduledAt,
        movedStart.endsAt,
      ),
    ).toBe(false);
  });
});

describe('application schedule D-day', () => {
  it.each([
    {
      name: 'same KST date across UTC midnight',
      referenceAt: '2026-12-21T15:00:00Z',
      scheduledAt: '2026-12-22T14:59:59.999Z',
      expected: 0,
    },
    {
      name: 'future date',
      referenceAt: '2026-12-22T12:00:00+09:00',
      scheduledAt: '2026-12-25T09:00:00+09:00',
      expected: 3,
    },
    {
      name: 'past date',
      referenceAt: '2026-12-22T12:00:00+09:00',
      scheduledAt: '2026-12-19T23:00:00+09:00',
      expected: -3,
    },
    {
      name: 'KST midnight within a UTC day',
      referenceAt: '2026-12-22T14:59:59.999Z',
      scheduledAt: '2026-12-22T15:00:00Z',
      expected: 1,
    },
    {
      name: 'previous KST date within a UTC day',
      referenceAt: '2026-12-22T15:00:00Z',
      scheduledAt: '2026-12-22T14:59:59.999Z',
      expected: -1,
    },
    {
      name: 'month end',
      referenceAt: '2026-04-30T23:59:00+09:00',
      scheduledAt: '2026-05-01T00:00:00+09:00',
      expected: 1,
    },
    {
      name: 'year end',
      referenceAt: '2026-12-31T23:59:00+09:00',
      scheduledAt: '2027-01-01T00:00:00+09:00',
      expected: 1,
    },
    {
      name: 'leap day',
      referenceAt: '2028-02-28T23:00:00+09:00',
      scheduledAt: '2028-02-29T00:00:00+09:00',
      expected: 1,
    },
    {
      name: 'across leap day',
      referenceAt: '2028-02-28T23:00:00+09:00',
      scheduledAt: '2028-03-01T00:00:00+09:00',
      expected: 2,
    },
    {
      name: 'non-leap February',
      referenceAt: '2100-02-28T23:00:00+09:00',
      scheduledAt: '2100-03-01T00:00:00+09:00',
      expected: 1,
    },
    {
      name: 'same instant with different offsets',
      referenceAt: '2026-12-22T00:00:00+09:00',
      scheduledAt: '2026-12-21T10:00:00-05:00',
      expected: 0,
    },
  ])(
    'returns $expected for $name',
    ({ referenceAt, scheduledAt, expected }) => {
      expect(
        calculateApplicationScheduleDDay(
          new Date(scheduledAt),
          new Date(referenceAt),
        ),
      ).toBe(expected);
    },
  );

  it('returns null for an undecided schedule', () => {
    expect(
      calculateApplicationScheduleDDay(null, new Date('2026-12-22T00:00:00Z')),
    ).toBeNull();
  });

  it('throws RangeError for an invalid scheduledAt', () => {
    const calculate = () =>
      calculateApplicationScheduleDDay(
        new Date(NaN),
        new Date('2026-12-22T00:00:00Z'),
      );

    expect(calculate).toThrow(RangeError);
    expect(calculate).toThrow('scheduledAt must be a valid Date');
  });

  it('throws RangeError for an invalid referenceAt', () => {
    const calculate = () =>
      calculateApplicationScheduleDDay(
        new Date('2026-12-22T00:00:00Z'),
        new Date(NaN),
      );

    expect(calculate).toThrow(RangeError);
    expect(calculate).toThrow('referenceAt must be a valid Date');
  });

  it('returns null for an undecided schedule even with an invalid referenceAt', () => {
    expect(calculateApplicationScheduleDDay(null, new Date(NaN))).toBeNull();
  });

  it('uses the injected reference instant consistently without mutating inputs', () => {
    const scheduledAt = new Date('2026-12-23T00:00:00+09:00');
    const referenceAt = new Date('2026-12-22T00:00:00+09:00');
    const scheduledTime = scheduledAt.getTime();
    const referenceTime = referenceAt.getTime();

    expect(calculateApplicationScheduleDDay(scheduledAt, referenceAt)).toBe(1);
    expect(
      calculateApplicationScheduleDDay(
        scheduledAt,
        new Date('2026-12-24T00:00:00+09:00'),
      ),
    ).toBe(-1);
    expect(calculateApplicationScheduleDDay(scheduledAt, referenceAt)).toBe(1);
    expect(scheduledAt.getTime()).toBe(scheduledTime);
    expect(referenceAt.getTime()).toBe(referenceTime);
  });
});
