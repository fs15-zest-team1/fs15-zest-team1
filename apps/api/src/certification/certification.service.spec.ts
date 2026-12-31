import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '@/common/app-error.js';
import { CertificationService } from './certification.service.js';
import type {
  CertificationRepository,
  CertificationTransaction,
} from './certification.repository.js';

const owned = {
  id: '11111111-1111-4111-8111-111111111111',
  userId: 'user-1',
  name: '정보처리기사',
  issuer: '한국산업인력공단',
  scoreOrGrade: '기사',
  acquiredAt: '2025-06-13',
  expiresAt: null,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  updatedAt: new Date('2026-12-01T00:00:00Z'),
};

function createService(overrides?: Partial<CertificationRepository>) {
  const repo = {
    findOwnedById: async () => owned,
    findOwnedByIdForUpdate: async () => owned,
    existsById: async () => true,
    findOwned: async () => [owned],
    insert: async (_tx: unknown, values: Record<string, unknown>) => ({
      ...owned,
      ...values,
    }),
    update: async (
      _tx: unknown,
      _userId: unknown,
      _id: unknown,
      values: Record<string, unknown>,
    ) => ({ ...owned, ...values }),
    delete: async () => true,
    transaction: async <T>(fn: (tx: unknown) => Promise<T>) => fn({}),
    ...overrides,
  } as unknown as CertificationRepository;
  return new CertificationService(repo);
}

describe('CertificationService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('rejects a blank name and an overlong issuer', async () => {
    const service = createService();
    await expect(
      service.createCertification('user-1', { name: '   ' }),
    ).rejects.toMatchObject({
      extensions: { code: 'VALIDATION_ERROR' },
    });
    await expect(
      service.createCertification('user-1', {
        name: 'TOEIC',
        issuer: 'x'.repeat(101),
      }),
    ).rejects.toBeInstanceOf(AppError);
  });

  it('returns FORBIDDEN when another user owns the certification', async () => {
    const service = createService({
      findOwnedById: async () => undefined,
      existsById: async () => true,
    });
    await expect(
      service.deleteCertification('user-1', owned.id),
    ).rejects.toMatchObject({
      extensions: { code: 'FORBIDDEN' },
    });
  });

  it('returns NOT_FOUND when the certification does not exist', async () => {
    const service = createService({
      findOwnedById: async () => undefined,
      findOwnedByIdForUpdate: async () => undefined,
      existsById: async () => false,
    });
    await expect(
      service.updateCertification('user-1', owned.id, { name: 'TOEIC' }),
    ).rejects.toMatchObject({
      extensions: { code: 'NOT_FOUND' },
    });
  });

  it('reuses the open transaction when denying update access', async () => {
    const tx = { id: 'tx-1' } as unknown as CertificationTransaction;
    const existsById = vi.fn(async () => false);
    const service = createService({
      findOwnedByIdForUpdate: async () => undefined,
      existsById,
      transaction: async (fn) => fn(tx),
    });
    await expect(
      service.updateCertification('user-1', owned.id, { name: 'TOEIC' }),
    ).rejects.toMatchObject({
      extensions: { code: 'NOT_FOUND' },
    });
    expect(existsById).toHaveBeenCalledWith(owned.id, tx);
  });

  it('reuses the open transaction when denying delete access', async () => {
    const tx = { id: 'tx-1' } as unknown as CertificationTransaction;
    const existsById = vi.fn(async () => true);
    const service = createService({
      delete: async () => false,
      existsById,
      transaction: async (fn) => fn(tx),
    });
    await expect(
      service.deleteCertification('user-1', owned.id),
    ).rejects.toMatchObject({
      extensions: { code: 'FORBIDDEN' },
    });
    expect(existsById).toHaveBeenCalledWith(owned.id, tx);
  });

  it('rejects an expiry date before the acquired date', async () => {
    const service = createService();
    await expect(
      service.createCertification('user-1', {
        name: 'TOEIC',
        acquiredAt: '2026-12-30',
        expiresAt: '2026-12-01',
      }),
    ).rejects.toMatchObject({
      extensions: {
        code: 'VALIDATION_ERROR',
        fieldErrors: { expiresAt: '만료일은 취득일 이후여야 해요.' },
      },
    });
  });

  it('clears optional fields on update and keeps omitted values', async () => {
    const update = vi.fn(
      async (
        _tx: unknown,
        _userId: unknown,
        _id: unknown,
        values: Record<string, unknown>,
      ) => ({ ...owned, ...values }),
    );
    const service = createService({ update });
    const updated = await service.updateCertification('user-1', owned.id, {
      issuer: '  ',
      expiresAt: '2026-12-22',
    });
    expect(update).toHaveBeenCalledWith(
      {},
      'user-1',
      owned.id,
      expect.objectContaining({
        name: '정보처리기사',
        issuer: null,
        scoreOrGrade: '기사',
        expiresAt: '2026-12-22',
      }),
    );
    expect(updated.expiresAt).toBe('2026-12-22');
  });

  it('returns only owned certifications expiring within 30 KST days', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T12:00:00+09:00'));
    const findOwned = vi.fn(async () => [
      { ...owned, id: 'soon-30', name: 'D-30', expiresAt: '2027-01-11' },
      { ...owned, id: 'no-expiry', name: '없음', expiresAt: null },
      { ...owned, id: 'today', name: 'D-day', expiresAt: '2026-12-12' },
      { ...owned, id: 'later', name: 'D-31', expiresAt: '2027-01-12' },
      { ...owned, id: 'expired', name: '만료', expiresAt: '2026-12-11' },
      { ...owned, id: 'soon-10', name: 'D-10', expiresAt: '2026-12-22' },
    ]);
    const service = createService({ findOwned });

    const items = await service.getExpiringCertifications('user-1');

    expect(findOwned).toHaveBeenCalledWith('user-1', undefined);
    expect(items.map((item) => item.id)).toEqual([
      'today',
      'soon-10',
      'soon-30',
    ]);
    expect(items.every((item) => item.isExpiringSoon)).toBe(true);
  });

  it('returns an empty list when no certification is expiring soon', async () => {
    const service = createService({
      findOwned: async () => [
        { ...owned, expiresAt: null },
        { ...owned, id: 'later', expiresAt: '2099-01-01' },
      ],
    });
    await expect(service.getExpiringCertifications('user-1')).resolves.toEqual(
      [],
    );
  });

  it('reuses the caller transaction when listing expiring certifications', async () => {
    const tx = { id: 'tx-1' } as unknown as CertificationTransaction;
    const findOwned = vi.fn(async () => []);
    const service = createService({ findOwned });
    await service.getExpiringCertifications('user-1', tx);
    expect(findOwned).toHaveBeenCalledWith('user-1', tx);
  });
});
