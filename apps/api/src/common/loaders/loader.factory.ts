import { Injectable } from '@nestjs/common';
import DataLoader from 'dataloader';
import {
  ApplicationRepository,
  type ApplicationStatusHistoryRow,
} from '../../application/application.repository.js';
import {
  ScheduleRepository,
  type ScheduleWithJob,
} from '../../schedule/schedule.repository.js';
import { UserRepository, type UserRow } from '../../user/user.repository.js';

@Injectable()
export class LoaderFactory {
  constructor(
    private users: UserRepository,
    private applications: ApplicationRepository,
    private schedules: ScheduleRepository,
  ) {}

  create() {
    return {
      statusHistoriesByApplication: new DataLoader<
        { userId: string; applicationId: string },
        ApplicationStatusHistoryRow[],
        string
      >(
        async (keys) => {
          const rows =
            await this.applications.findStatusHistoriesByApplicationIds(
              keys.map((key) => key.userId),
              keys.map((key) => key.applicationId),
            );
          return keys.map((key) =>
            rows.filter(
              (row) =>
                row.userId === key.userId &&
                row.applicationId === key.applicationId,
            ),
          );
        },
        { cacheKeyFn: (key) => `${key.userId}:${key.applicationId}` },
      ),
      schedulesByApplication: new DataLoader<
        { userId: string; applicationId: string },
        ScheduleWithJob[],
        string
      >(
        async (keys) => {
          const rows = await this.schedules.findByApplicationIds(
            keys.map((key) => key.userId),
            keys.map((key) => key.applicationId),
          );
          return keys.map((key) =>
            rows.filter(
              (row) =>
                row.userId === key.userId &&
                row.applicationId === key.applicationId,
            ),
          );
        },
        { cacheKeyFn: (key) => `${key.userId}:${key.applicationId}` },
      ),
      userById: new DataLoader<string, UserRow | null>(async (ids) => {
        const rows = await this.users.findActiveByIds(ids);
        const map = new Map(rows.map((r) => [r.id, r]));
        return ids.map((id) => map.get(id) ?? null);
      }),
    };
  }
}

export type Loaders = ReturnType<LoaderFactory['create']>;
