import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { DB, type Db } from '@/db/db.module.js';
import { certifications } from '@/db/schema/index.js';

export type CertificationRow = typeof certifications.$inferSelect;
export type CertificationTransaction = Parameters<
  Parameters<Db['transaction']>[0]
>[0];

function ownedCertification(userId: string, certificationId: string) {
  return and(
    eq(certifications.userId, userId),
    eq(certifications.id, certificationId),
  );
}

@Injectable()
export class CertificationRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  private conn(tx?: CertificationTransaction) {
    return tx ?? this.db;
  }

  async findOwnedById(
    userId: string,
    certificationId: string,
    tx?: CertificationTransaction,
  ): Promise<CertificationRow | undefined> {
    const [row] = await this.conn(tx)
      .select()
      .from(certifications)
      .where(ownedCertification(userId, certificationId));
    return row;
  }

  async findOwnedByIdForUpdate(
    tx: CertificationTransaction,
    userId: string,
    certificationId: string,
  ): Promise<CertificationRow | undefined> {
    const [row] = await tx
      .select()
      .from(certifications)
      .where(ownedCertification(userId, certificationId))
      .for('update');
    return row;
  }

  async existsById(
    certificationId: string,
    tx?: CertificationTransaction,
  ): Promise<boolean> {
    const [row] = await this.conn(tx)
      .select({ id: certifications.id })
      .from(certifications)
      .where(eq(certifications.id, certificationId));
    return Boolean(row);
  }

  async findOwned(
    userId: string,
    tx?: CertificationTransaction,
  ): Promise<CertificationRow[]> {
    return this.conn(tx)
      .select()
      .from(certifications)
      .where(eq(certifications.userId, userId))
      .orderBy(desc(certifications.createdAt), desc(certifications.id));
  }

  async insert(
    tx: CertificationTransaction,
    values: typeof certifications.$inferInsert,
  ): Promise<CertificationRow> {
    const [row] = await tx.insert(certifications).values(values).returning();
    return row;
  }

  async update(
    tx: CertificationTransaction,
    userId: string,
    certificationId: string,
    values: Partial<typeof certifications.$inferInsert>,
  ): Promise<CertificationRow | undefined> {
    const [row] = await tx
      .update(certifications)
      .set({ ...values, updatedAt: new Date() })
      .where(ownedCertification(userId, certificationId))
      .returning();
    return row;
  }

  async delete(
    tx: CertificationTransaction,
    userId: string,
    certificationId: string,
  ): Promise<boolean> {
    const [row] = await tx
      .delete(certifications)
      .where(ownedCertification(userId, certificationId))
      .returning({ id: certifications.id });
    return Boolean(row);
  }

  async transaction<T>(
    fn: (tx: CertificationTransaction) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(fn);
  }
}
