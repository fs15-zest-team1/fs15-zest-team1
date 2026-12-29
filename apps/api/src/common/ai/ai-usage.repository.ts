import { Inject, Injectable } from '@nestjs/common';
import { DB, type Db } from '../../db/db.module.js';
import { aiUsageLogs } from '../../db/schema/index.js';

@Injectable()
export class AiUsageRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async create(log: typeof aiUsageLogs.$inferInsert) {
    await this.db.insert(aiUsageLogs).values(log);
  }
}
