import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { AppError, ErrorCode } from '@/common/app-error.js';
import { isCalendarDate } from '@/experience/graphql-date.js';
import { certificationExpiry } from './certification-expiry.js';
import type {
  CreateCertificationInput,
  UpdateCertificationInput,
} from './certification.model.js';
import {
  CertificationRepository,
  type CertificationRow,
  type CertificationTransaction,
} from './certification.repository.js';

export type CertificationView = CertificationRow & {
  daysUntilExpiry: number | null;
  isExpiringSoon: boolean;
};

const requiredText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${label}을 입력해 주세요.`)
    .max(max, `${label}은 ${max}자 이하여야 합니다.`);

const optionalText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, `${label}은 ${max}자 이하여야 합니다.`)
    .nullable()
    .optional();

function emptyToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function validationError(fieldErrors: Record<string, string>): AppError {
  return new AppError(ErrorCode.VALIDATION_ERROR, '입력값을 확인해 주세요.', {
    fieldErrors,
  });
}

function parseDate(value: string | null | undefined, field: string) {
  if (value == null || value === '') return null;
  if (!isCalendarDate(value)) {
    throw validationError({ [field]: '날짜는 YYYY-MM-DD 형식이어야 합니다.' });
  }
  return value;
}

function requireUuid(id: string) {
  if (!z.guid().safeParse(id).success) {
    throw new AppError(ErrorCode.NOT_FOUND, '스펙을 찾을 수 없습니다.');
  }
  return id;
}

@Injectable()
export class CertificationService {
  constructor(private readonly repo: CertificationRepository) {}

  private toView(row: CertificationRow, now = new Date()): CertificationView {
    return { ...row, ...certificationExpiry(row.expiresAt, now) };
  }

  private async denyAccess(
    certificationId: string,
    tx?: CertificationTransaction,
  ): Promise<never> {
    if (await this.repo.existsById(certificationId, tx)) {
      throw new AppError(ErrorCode.FORBIDDEN, '스펙에 접근할 수 없습니다.');
    }
    throw new AppError(ErrorCode.NOT_FOUND, '스펙을 찾을 수 없습니다.');
  }

  private parseWritableFields(input: {
    name: string;
    issuer?: string | null;
    scoreOrGrade?: string | null;
    acquiredAt?: string | null;
    expiresAt?: string | null;
  }) {
    const fieldErrors: Record<string, string> = {};
    const name = requiredText('시험·자격명', 100).safeParse(input.name);
    if (!name.success) {
      fieldErrors.name =
        name.error.issues[0]?.message ?? '입력값을 확인해 주세요.';
    }

    const issuerValue = emptyToNull(input.issuer);
    const issuer = optionalText('발급 기관', 100).safeParse(issuerValue);
    if (!issuer.success) {
      fieldErrors.issuer =
        issuer.error.issues[0]?.message ?? '입력값을 확인해 주세요.';
    }

    const scoreValue = emptyToNull(input.scoreOrGrade);
    const scoreOrGrade = optionalText('등급·점수', 50).safeParse(scoreValue);
    if (!scoreOrGrade.success) {
      fieldErrors.scoreOrGrade =
        scoreOrGrade.error.issues[0]?.message ?? '입력값을 확인해 주세요.';
    }

    const acquiredAt = parseDate(input.acquiredAt, 'acquiredAt');
    const expiresAt = parseDate(input.expiresAt, 'expiresAt');
    if (acquiredAt && expiresAt && acquiredAt > expiresAt) {
      fieldErrors.expiresAt = '만료일은 취득일 이후여야 해요.';
    }

    if (Object.keys(fieldErrors).length > 0) throw validationError(fieldErrors);

    return {
      name: name.data!,
      issuer: issuer.data ?? null,
      scoreOrGrade: scoreOrGrade.data ?? null,
      acquiredAt,
      expiresAt,
    };
  }

  async getCertifications(userId: string) {
    const rows = await this.repo.findOwned(userId);
    const now = new Date();
    return rows.map((row) => this.toView(row, now));
  }

  async getExpiringCertifications(
    userId: string,
    tx?: CertificationTransaction,
  ) {
    const rows = await this.repo.findOwned(userId, tx);
    const now = new Date();
    return rows
      .map((row) => this.toView(row, now))
      .filter((item) => item.isExpiringSoon)
      .sort((left, right) => {
        const byExpiry = (left.expiresAt ?? '').localeCompare(
          right.expiresAt ?? '',
        );
        return byExpiry !== 0 ? byExpiry : left.id.localeCompare(right.id);
      });
  }

  async getCertification(userId: string, certificationId: string) {
    const id = requireUuid(certificationId);
    const row = await this.repo.findOwnedById(userId, id);
    if (!row) return this.denyAccess(id);
    return this.toView(row);
  }

  async createCertification(userId: string, input: CreateCertificationInput) {
    const values = this.parseWritableFields(input);
    return this.repo.transaction(async (tx) => {
      const row = await this.repo.insert(tx, { userId, ...values });
      return this.toView(row);
    });
  }

  async updateCertification(
    userId: string,
    certificationId: string,
    input: UpdateCertificationInput,
  ) {
    const id = requireUuid(certificationId);
    if (input.name === null) {
      throw validationError({ name: '시험·자격명을 입력해 주세요.' });
    }

    return this.repo.transaction(async (tx) => {
      const current = await this.repo.findOwnedByIdForUpdate(tx, userId, id);
      if (!current) return this.denyAccess(id, tx);
      const values = this.parseWritableFields({
        name: input.name ?? current.name,
        issuer: input.issuer === undefined ? current.issuer : input.issuer,
        scoreOrGrade:
          input.scoreOrGrade === undefined
            ? current.scoreOrGrade
            : input.scoreOrGrade,
        acquiredAt:
          input.acquiredAt === undefined
            ? current.acquiredAt
            : input.acquiredAt,
        expiresAt:
          input.expiresAt === undefined ? current.expiresAt : input.expiresAt,
      });
      const updated = await this.repo.update(tx, userId, current.id, values);
      if (!updated) return this.denyAccess(current.id, tx);
      return this.toView(updated);
    });
  }

  async deleteCertification(userId: string, certificationId: string) {
    const current = await this.getCertification(userId, certificationId);
    return this.repo.transaction(async (tx) => {
      const deleted = await this.repo.delete(tx, userId, current.id);
      if (!deleted) return this.denyAccess(current.id, tx);
      return true;
    });
  }
}
