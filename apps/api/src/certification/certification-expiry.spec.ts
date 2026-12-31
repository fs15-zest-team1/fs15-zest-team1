import { describe, expect, it } from 'vitest';
import { certificationExpiry } from './certification-expiry.js';

describe('certificationExpiry', () => {
  const noonKst = new Date('2026-12-12T12:00:00+09:00');

  it('returns no remaining days when the expiry date is missing', () => {
    expect(certificationExpiry(null, noonKst)).toEqual({
      daysUntilExpiry: null,
      isExpiringSoon: false,
    });
  });

  it('counts remaining KST calendar days including today', () => {
    expect(certificationExpiry('2026-12-12', noonKst)).toEqual({
      daysUntilExpiry: 0,
      isExpiringSoon: true,
    });
    expect(certificationExpiry('2026-12-22', noonKst)).toEqual({
      daysUntilExpiry: 10,
      isExpiringSoon: true,
    });
    expect(certificationExpiry('2027-01-11', noonKst)).toEqual({
      daysUntilExpiry: 30,
      isExpiringSoon: true,
    });
  });

  it('does not mark dates beyond 30 days or already expired as expiring soon', () => {
    expect(certificationExpiry('2027-01-12', noonKst)).toEqual({
      daysUntilExpiry: 31,
      isExpiringSoon: false,
    });
    expect(certificationExpiry('2026-12-11', noonKst)).toEqual({
      daysUntilExpiry: -1,
      isExpiringSoon: false,
    });
  });

  it('uses the KST calendar day even when the instant is still the previous UTC day', () => {
    const justAfterKstMidnight = new Date('2026-12-12T00:30:00+09:00');
    expect(certificationExpiry('2026-12-12', justAfterKstMidnight)).toEqual({
      daysUntilExpiry: 0,
      isExpiringSoon: true,
    });
  });

  it('keeps years below 100 instead of mapping them into the 1900s', () => {
    const referenceAt = new Date('2026-12-30T12:00:00+09:00');
    const year99 = certificationExpiry('0099-12-30', referenceAt);
    const mapped1900s = certificationExpiry('1999-12-30', referenceAt);
    expect(year99.daysUntilExpiry).not.toBe(mapped1900s.daysUntilExpiry);
    expect(year99.daysUntilExpiry).toBeLessThan(-700_000);
  });
});
