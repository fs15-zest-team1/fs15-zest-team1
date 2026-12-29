import { Inject, Injectable } from '@nestjs/common';
import type { ApplicationTransaction } from '../application/application.repository.js';
import { ApplicationService } from '../application/application.service.js';
import { AppError, ErrorCode } from '../common/app-error.js';
import { DB, type Db } from '../db/db.module.js';
import {
  createCoverLetterSchema,
  parseCoverLetterInput,
  updateCoverLetterSchema,
} from './cover-letter-input.js';
import type {
  CreateCoverLetterInput,
  UpdateCoverLetterInput,
} from './cover-letter.model.js';
import {
  CoverLetterRepository,
  type CoverLetterRow,
} from './cover-letter.repository.js';

@Injectable()
export class CoverLetterService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly repo: CoverLetterRepository,
    private readonly applications: ApplicationService,
  ) {}

  async getCoverLetters(
    userId: string,
    applicationId: string,
  ): Promise<CoverLetterRow[]> {
    await this.applications.getApplication(userId, applicationId);
    return this.repo.findByApplicationId(applicationId);
  }

  async getCoverLetter(
    userId: string,
    coverLetterId: string,
    tx?: ApplicationTransaction,
  ): Promise<CoverLetterRow> {
    const row = await this.repo.findOwnedById(userId, coverLetterId, tx);
    if (row) return row;
    if (await this.repo.existsUndeletedById(coverLetterId, tx)) {
      throw new AppError(
        ErrorCode.FORBIDDEN,
        '자기소개서에 접근할 수 없습니다.',
      );
    }
    throw new AppError(ErrorCode.NOT_FOUND, '자기소개서를 찾을 수 없습니다.');
  }

  createCoverLetter(
    userId: string,
    applicationId: string,
    input: CreateCoverLetterInput,
  ): Promise<CoverLetterRow> {
    return this.db.transaction(
      async (tx) => {
        await this.applications.lockActiveApplication(
          tx,
          userId,
          applicationId,
        );
        const { questionOrder, ...values } = parseCoverLetterInput(
          createCoverLetterSchema,
          input,
        );
        const siblings = await this.repo.lockByApplicationId(tx, applicationId);
        const created = await this.repo.insert(tx, {
          ...values,
          applicationId,
          questionOrder: (siblings.at(-1)?.questionOrder ?? 0) + 1,
        });
        await this.arrange(tx, siblings, created, questionOrder ?? undefined);
        return this.getCoverLetter(userId, created.id, tx);
      },
      { isolationLevel: 'read committed' },
    );
  }

  updateCoverLetter(
    userId: string,
    coverLetterId: string,
    input: UpdateCoverLetterInput,
  ): Promise<CoverLetterRow> {
    return this.db.transaction(
      async (tx) => {
        const { target, others } = await this.lockForChange(
          tx,
          userId,
          coverLetterId,
        );
        const { questionOrder, ...changes } = parseCoverLetterInput(
          updateCoverLetterSchema,
          input,
        );
        if (Object.values(changes).some((value) => value !== undefined)) {
          await this.repo.update(tx, coverLetterId, changes);
        }
        if (questionOrder !== undefined) {
          await this.arrange(tx, others, target, questionOrder);
        }
        return this.getCoverLetter(userId, coverLetterId, tx);
      },
      { isolationLevel: 'read committed' },
    );
  }

  deleteCoverLetter(userId: string, coverLetterId: string): Promise<boolean> {
    return this.db.transaction(
      async (tx) => {
        const { others } = await this.lockForChange(tx, userId, coverLetterId);
        await this.repo.delete(tx, coverLetterId);
        await this.arrange(tx, others);
        return true;
      },
      { isolationLevel: 'read committed' },
    );
  }

  // Lock order: applications, then cover_letters.
  private async lockForChange(
    tx: ApplicationTransaction,
    userId: string,
    coverLetterId: string,
  ) {
    const found = await this.getCoverLetter(userId, coverLetterId, tx);
    await this.applications.lockActiveApplication(
      tx,
      userId,
      found.applicationId,
    );
    const rows = await this.repo.lockByApplicationId(tx, found.applicationId);
    const target = rows.find((row) => row.id === coverLetterId);
    // Deleted by another request while this one waited for the lock.
    if (!target) {
      throw new AppError(ErrorCode.NOT_FOUND, '자기소개서를 찾을 수 없습니다.');
    }
    return { target, others: rows.filter((row) => row !== target) };
  }

  // Keeps the orders at 1..n. `target` goes to `position`; a position past the
  // end means last.
  private async arrange(
    tx: ApplicationTransaction,
    others: CoverLetterRow[],
    target?: CoverLetterRow,
    position = others.length + 1,
  ): Promise<void> {
    const rows = target ? others.toSpliced(position - 1, 0, target) : others;
    await this.repo.updateOrders(
      tx,
      rows
        .map((row, index) => ({ row, questionOrder: index + 1 }))
        .filter(({ row, questionOrder }) => row.questionOrder !== questionOrder)
        .map(({ row, questionOrder }) => ({ id: row.id, questionOrder })),
    );
  }
}
