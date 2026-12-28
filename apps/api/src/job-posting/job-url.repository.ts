import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, isNotNull, isNull } from 'drizzle-orm';
import { DB, type Db } from '../db/db.module.js';
import { applications, jobPostings } from '../db/schema/index.js';

// Only the comparison key is normalized. Keep the user's source URL intact.
export function comparisonUrl(source: string | null | undefined) {
  if (!source?.trim() || !URL.canParse(source.trim())) return null;
  const url = new URL(source.trim());
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  // Do not re-encode unrelated values (for example %20 as +) when dropping ads.
  const query = url.search
    .slice(1)
    .split('&')
    .filter((pair) => {
      // The first '?' is a delimiter. Any '?' in the pair belongs to its key.
      const name = new URLSearchParams('?' + pair).keys().next().value;
      return !name || !/^(utm_.*|gclid|fbclid)$/i.test(name);
    })
    .join('&');
  url.search = query ? '?' + query : '';
  return url.href;
}

@Injectable()
export class JobUrlRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async findLatestApplicationId(userId: string, source?: string | null) {
    const key = comparisonUrl(source);
    if (!key) return null;
    const rows = await this.db
      .select({ id: applications.id, sourceUrl: jobPostings.sourceUrl })
      .from(jobPostings)
      .innerJoin(applications, eq(applications.jobPostingId, jobPostings.id))
      .where(
        and(
          eq(jobPostings.userId, userId),
          eq(applications.userId, userId),
          isNull(jobPostings.deletedAt),
          isNull(applications.deletedAt),
          isNotNull(jobPostings.sourceUrl),
        ),
      )
      .orderBy(desc(applications.createdAt), desc(applications.id));
    return rows.find((row) => comparisonUrl(row.sourceUrl) === key)?.id ?? null;
  }
}
