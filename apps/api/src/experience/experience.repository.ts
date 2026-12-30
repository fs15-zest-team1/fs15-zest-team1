import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  desc,
  eq,
  exists,
  ilike,
  inArray,
  isNull,
  or,
  sql,
} from 'drizzle-orm';
import { DB, type Db } from '@/db/db.module.js';
import { experienceTags, experiences, tags } from '@/db/schema/index.js';
import type {
  CompetencyAxis,
  ExperienceSourceType,
} from './experience.model.js';

export type ExperienceRow = typeof experiences.$inferSelect;
export type TagRow = typeof tags.$inferSelect;
export type ExperienceTagRow = typeof experienceTags.$inferSelect;
export type ExperienceTransaction = Parameters<
  Parameters<Db['transaction']>[0]
>[0];

export type ExperienceListFilter = {
  query?: string | null;
  tagIds?: string[] | null;
  axis?: CompetencyAxis | null;
  sourceType?: ExperienceSourceType | null;
};

export type TagListFilter = {
  onlyActive?: boolean | null;
  axis?: CompetencyAxis | null;
  targetCategory?: TagRow['targetCategory'];
};

export type ExperienceTagMappingRow = {
  experienceId: string;
  isAiSuggested: boolean;
  createdAt: Date;
  tag: TagRow;
};

function containsPattern(text: string) {
  return `%${text.replace(/[\\%_]/g, '\\$&')}%`;
}

function ownedUndeletedExperience(userId: string, experienceId: string) {
  return and(
    eq(experiences.userId, userId),
    eq(experiences.id, experienceId),
    isNull(experiences.deletedAt),
  );
}

@Injectable()
export class ExperienceRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  private conn(tx?: ExperienceTransaction) {
    return tx ?? this.db;
  }

  async findOwnedUndeletedById(
    userId: string,
    experienceId: string,
    tx?: ExperienceTransaction,
  ): Promise<ExperienceRow | undefined> {
    const [row] = await this.conn(tx)
      .select()
      .from(experiences)
      .where(ownedUndeletedExperience(userId, experienceId));
    return row;
  }

  async findOwnedUndeletedBySourceUrl(
    userId: string,
    sourceUrl: string,
    tx?: ExperienceTransaction,
  ): Promise<ExperienceRow | undefined> {
    const [row] = await this.conn(tx)
      .select()
      .from(experiences)
      .where(
        and(
          eq(experiences.userId, userId),
          isNull(experiences.deletedAt),
          sql`lower(${experiences.sourceUrl}) = ${sourceUrl.toLowerCase()}`,
        ),
      )
      .orderBy(desc(experiences.updatedAt));
    return row;
  }

  async existsUndeletedById(
    experienceId: string,
    tx?: ExperienceTransaction,
  ): Promise<boolean> {
    const [row] = await this.conn(tx)
      .select({ id: experiences.id })
      .from(experiences)
      .where(
        and(eq(experiences.id, experienceId), isNull(experiences.deletedAt)),
      );
    return Boolean(row);
  }

  async findOwnedUndeleted(
    userId: string,
    filter: ExperienceListFilter = {},
    tx?: ExperienceTransaction,
  ): Promise<ExperienceRow[]> {
    const conn = this.conn(tx);
    const conditions = [
      eq(experiences.userId, userId),
      isNull(experiences.deletedAt),
    ];
    const query = filter.query?.trim();
    if (query) {
      const pattern = containsPattern(query);
      conditions.push(
        or(
          ilike(experiences.title, pattern),
          ilike(experiences.roleTitle, pattern),
          ilike(experiences.situation, pattern),
          ilike(experiences.task, pattern),
          ilike(experiences.action, pattern),
          ilike(experiences.result, pattern),
          sql`${experiences.toolsAndSkills}::text ILIKE ${pattern}`,
        )!,
      );
    }
    if (filter.sourceType) {
      conditions.push(eq(experiences.sourceType, filter.sourceType));
    }
    if (filter.tagIds?.length) {
      conditions.push(
        exists(
          conn
            .select({ experienceId: experienceTags.experienceId })
            .from(experienceTags)
            .where(
              and(
                eq(experienceTags.experienceId, experiences.id),
                inArray(experienceTags.tagId, filter.tagIds),
              ),
            ),
        ),
      );
    }
    if (filter.axis) {
      conditions.push(
        exists(
          conn
            .select({ experienceId: experienceTags.experienceId })
            .from(experienceTags)
            .innerJoin(tags, eq(tags.id, experienceTags.tagId))
            .where(
              and(
                eq(experienceTags.experienceId, experiences.id),
                eq(tags.axis, filter.axis),
              ),
            ),
        ),
      );
    }

    return conn
      .select()
      .from(experiences)
      .where(and(...conditions))
      .orderBy(desc(experiences.updatedAt), desc(experiences.createdAt));
  }

  async insertExperience(
    tx: ExperienceTransaction,
    values: typeof experiences.$inferInsert,
  ): Promise<ExperienceRow> {
    const [row] = await tx.insert(experiences).values(values).returning();
    return row;
  }

  async updateExperience(
    tx: ExperienceTransaction,
    userId: string,
    experienceId: string,
    values: Partial<typeof experiences.$inferInsert>,
  ): Promise<ExperienceRow | undefined> {
    const [row] = await tx
      .update(experiences)
      .set({ ...values, updatedAt: new Date() })
      .where(ownedUndeletedExperience(userId, experienceId))
      .returning();
    return row;
  }

  async softDelete(
    tx: ExperienceTransaction,
    userId: string,
    experienceId: string,
  ): Promise<boolean> {
    const [row] = await tx
      .update(experiences)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(ownedUndeletedExperience(userId, experienceId))
      .returning({ id: experiences.id });
    return Boolean(row);
  }

  async findTagMappingsByExperienceIds(
    experienceIds: readonly string[],
    tx?: ExperienceTransaction,
  ): Promise<ExperienceTagMappingRow[]> {
    if (experienceIds.length === 0) return [];
    const rows = await this.conn(tx)
      .select({
        experienceId: experienceTags.experienceId,
        isAiSuggested: experienceTags.isAiSuggested,
        createdAt: experienceTags.createdAt,
        tag: tags,
      })
      .from(experienceTags)
      .innerJoin(tags, eq(tags.id, experienceTags.tagId))
      .where(inArray(experienceTags.experienceId, [...experienceIds]))
      .orderBy(asc(tags.displayOrder), asc(tags.name));
    return rows;
  }

  async findTagMappings(
    experienceId: string,
    tx?: ExperienceTransaction,
  ): Promise<ExperienceTagMappingRow[]> {
    return this.conn(tx)
      .select({
        experienceId: experienceTags.experienceId,
        isAiSuggested: experienceTags.isAiSuggested,
        createdAt: experienceTags.createdAt,
        tag: tags,
      })
      .from(experienceTags)
      .innerJoin(tags, eq(tags.id, experienceTags.tagId))
      .where(eq(experienceTags.experienceId, experienceId));
  }

  async replaceTags(
    tx: ExperienceTransaction,
    experienceId: string,
    mappings: { tagId: string; isAiSuggested: boolean }[],
  ): Promise<void> {
    await tx
      .delete(experienceTags)
      .where(eq(experienceTags.experienceId, experienceId));
    if (mappings.length === 0) return;
    await tx.insert(experienceTags).values(
      mappings.map((mapping) => ({
        experienceId,
        tagId: mapping.tagId,
        isAiSuggested: mapping.isAiSuggested,
      })),
    );
  }

  async syncTagMappings(
    tx: ExperienceTransaction,
    experienceId: string,
    existing: ExperienceTagMappingRow[],
    next: { tagId: string; isAiSuggested: boolean }[],
  ): Promise<void> {
    const existingById = new Map(existing.map((row) => [row.tag.id, row]));
    const nextById = new Map(next.map((mapping) => [mapping.tagId, mapping]));
    const removedIds = existing
      .filter((row) => !nextById.has(row.tag.id))
      .map((row) => row.tag.id);
    const added = next.filter((mapping) => !existingById.has(mapping.tagId));
    const changed = next.filter((mapping) => {
      const current = existingById.get(mapping.tagId);
      return current != null && current.isAiSuggested !== mapping.isAiSuggested;
    });

    if (removedIds.length === 0 && added.length === 0 && changed.length === 0) {
      return;
    }
    if (removedIds.length > 0) {
      await tx
        .delete(experienceTags)
        .where(
          and(
            eq(experienceTags.experienceId, experienceId),
            inArray(experienceTags.tagId, removedIds),
          ),
        );
    }
    if (added.length > 0) {
      await tx.insert(experienceTags).values(
        added.map((mapping) => ({
          experienceId,
          tagId: mapping.tagId,
          isAiSuggested: mapping.isAiSuggested,
        })),
      );
    }
    for (const mapping of changed) {
      await tx
        .update(experienceTags)
        .set({ isAiSuggested: mapping.isAiSuggested })
        .where(
          and(
            eq(experienceTags.experienceId, experienceId),
            eq(experienceTags.tagId, mapping.tagId),
          ),
        );
    }
  }

  async findTagsByIds(
    tagIds: readonly string[],
    tx?: ExperienceTransaction,
  ): Promise<TagRow[]> {
    if (tagIds.length === 0) return [];
    return this.conn(tx)
      .select()
      .from(tags)
      .where(inArray(tags.id, [...tagIds]));
  }

  async listTags(filter: TagListFilter = {}): Promise<TagRow[]> {
    const conditions = [];
    if (filter.onlyActive !== false) conditions.push(eq(tags.isActive, true));
    if (filter.axis) conditions.push(eq(tags.axis, filter.axis));
    if (filter.targetCategory) {
      conditions.push(eq(tags.targetCategory, filter.targetCategory));
    }
    return this.db
      .select()
      .from(tags)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(asc(tags.displayOrder), asc(tags.name));
  }

  async listActiveTags(): Promise<TagRow[]> {
    return this.listTags({ onlyActive: true });
  }

  async transaction<T>(
    fn: (tx: ExperienceTransaction) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(fn);
  }
}
