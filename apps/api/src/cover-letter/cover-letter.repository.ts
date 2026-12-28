import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  eq,
  getTableColumns,
  inArray,
  isNull,
  sql,
} from 'drizzle-orm';
import type { ApplicationTransaction } from '../application/application.repository.js';
import { DB, type Db } from '../db/db.module.js';
import { applications, coverLetters } from '../db/schema/index.js';

export type CoverLetterRow = typeof coverLetters.$inferSelect;
export type NewCoverLetter = Pick<
  CoverLetterRow,
  | 'applicationId'
  | 'questionOrder'
  | 'questionText'
  | 'charLimit'
  | 'includeSpaces'
>;
export type CoverLetterChanges = Partial<
  Pick<
    CoverLetterRow,
    'questionText' | 'charLimit' | 'includeSpaces' | 'content' | 'isAiDraft'
  >
>;

// Added to moving rows so they never collide with a final order mid-update.
const TEMPORARY_ORDER_OFFSET = 1_000_000;

// Every lookup by id joins the parent so deleted applications never leak rows.
const undeletedParent = and(
  eq(applications.id, coverLetters.applicationId),
  isNull(applications.deletedAt),
);

@Injectable()
export class CoverLetterRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async findOwnedById(
    userId: string,
    coverLetterId: string,
    tx?: ApplicationTransaction,
  ): Promise<CoverLetterRow | undefined> {
    const [row] = await (tx ?? this.db)
      .select(getTableColumns(coverLetters))
      .from(coverLetters)
      .innerJoin(applications, undeletedParent)
      .where(
        and(
          eq(applications.userId, userId),
          eq(coverLetters.id, coverLetterId),
        ),
      );
    return row;
  }

  // Existence probe only, to tell FORBIDDEN from NOT_FOUND.
  async existsUndeletedById(
    coverLetterId: string,
    tx?: ApplicationTransaction,
  ): Promise<boolean> {
    const [row] = await (tx ?? this.db)
      .select({ present: sql<number>`1` })
      .from(coverLetters)
      .innerJoin(applications, undeletedParent)
      .where(eq(coverLetters.id, coverLetterId));
    return row !== undefined;
  }

  // The caller has already checked access to the application.
  findByApplicationId(applicationId: string): Promise<CoverLetterRow[]> {
    return this.db
      .select()
      .from(coverLetters)
      .where(eq(coverLetters.applicationId, applicationId))
      .orderBy(asc(coverLetters.questionOrder));
  }

  // Call after locking the application: applications, then cover_letters.
  lockByApplicationId(
    tx: ApplicationTransaction,
    applicationId: string,
  ): Promise<CoverLetterRow[]> {
    return tx
      .select()
      .from(coverLetters)
      .where(eq(coverLetters.applicationId, applicationId))
      .orderBy(asc(coverLetters.questionOrder))
      .for('update');
  }

  async insert(
    tx: ApplicationTransaction,
    values: NewCoverLetter,
  ): Promise<CoverLetterRow> {
    const [row] = await tx.insert(coverLetters).values(values).returning();
    return row;
  }

  async update(
    tx: ApplicationTransaction,
    coverLetterId: string,
    changes: CoverLetterChanges,
  ): Promise<void> {
    await tx
      .update(coverLetters)
      .set(changes)
      .where(eq(coverLetters.id, coverLetterId));
  }

  async delete(
    tx: ApplicationTransaction,
    coverLetterId: string,
  ): Promise<void> {
    await tx.delete(coverLetters).where(eq(coverLetters.id, coverLetterId));
  }

  // Two passes because UNIQUE(application_id, question_order) is checked per
  // row (03_API_CONTRACT 6-4).
  async updateOrders(
    tx: ApplicationTransaction,
    moves: { id: string; questionOrder: number }[],
  ): Promise<void> {
    if (moves.length === 0) return;
    await tx
      .update(coverLetters)
      .set({
        questionOrder: sql`${coverLetters.questionOrder} + ${TEMPORARY_ORDER_OFFSET}`,
      })
      .where(
        inArray(
          coverLetters.id,
          moves.map((move) => move.id),
        ),
      );
    for (const { id, questionOrder } of moves) {
      await tx
        .update(coverLetters)
        .set({ questionOrder })
        .where(eq(coverLetters.id, id));
    }
  }
}
