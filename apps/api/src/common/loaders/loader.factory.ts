import { Injectable } from '@nestjs/common';
import type { GapAnalysisService } from '@/gap-analysis/gap-analysis.service.js';
import type { JobGapAnalysis } from '@/gap-analysis/gap-analysis.model.js';
import DataLoader from 'dataloader';
import {
  ApplicationRepository,
  type ApplicationStatusHistoryRow,
} from '@/application/application.repository.js';
import {
  ExperienceRepository,
  type ExperienceTagMappingRow,
} from '@/experience/experience.repository.js';
import {
  JobPostingRepository,
  type JobPostingRow,
} from '@/job-posting/job-posting.repository.js';
import {
  ScheduleRepository,
  type ScheduleWithJob,
} from '@/schedule/schedule.repository.js';
import { UserRepository, type UserRow } from '@/user/user.repository.js';

@Injectable()
export class LoaderFactory {
  constructor(
    private users: UserRepository,
    private applications: ApplicationRepository,
    private schedules: ScheduleRepository,
    private jobPostings: JobPostingRepository,
    private experiences: ExperienceRepository,
  ) {}

  create(gaps: GapAnalysisService) {
    return {
      gapByApplication: new DataLoader<
        { userId: string; applicationId: string },
        JobGapAnalysis | null,
        string
      >(
        async (keys) => {
          const users = new Set(keys.map((key) => key.userId));
          const results = new Map(
            await Promise.all(
              Array.from(
                users,
                async (userId) =>
                  [
                    userId,
                    await gaps.getMany(
                      userId,
                      keys
                        .filter((key) => key.userId === userId)
                        .map((key) => key.applicationId),
                    ),
                  ] as const,
              ),
            ),
          );
          return keys.map(
            (key) => results.get(key.userId)?.get(key.applicationId) ?? null,
          );
        },
        { cacheKeyFn: (key) => `${key.userId}:${key.applicationId}` },
      ),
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
      jobPostingById: new DataLoader<
        { userId: string; jobPostingId: string },
        JobPostingRow | null,
        string
      >(
        async (keys) => {
          // The repository takes one owner per query.
          const userIds = [...new Set(keys.map((key) => key.userId))];
          const rows = await Promise.all(
            userIds.map((userId) =>
              this.jobPostings.findOwnedByIds(
                userId,
                keys
                  .filter((key) => key.userId === userId)
                  .map((key) => key.jobPostingId),
              ),
            ),
          );
          const map = new Map(rows.flat().map((row) => [row.id, row]));
          return keys.map((key) => {
            const row = map.get(key.jobPostingId);
            return row?.userId === key.userId ? row : null;
          });
        },
        { cacheKeyFn: (key) => `${key.userId}:${key.jobPostingId}` },
      ),
      tagsByExperienceId: new DataLoader<string, ExperienceTagMappingRow[]>(
        async (experienceIds) => {
          const rows =
            await this.experiences.findTagMappingsByExperienceIds(
              experienceIds,
            );
          return experienceIds.map((experienceId) =>
            rows.filter((row) => row.experienceId === experienceId),
          );
        },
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
