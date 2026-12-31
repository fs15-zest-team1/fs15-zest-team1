import { Inject, Injectable } from '@nestjs/common';
import { ApplicationService } from '@/application/application.service.js';
import type { ApplicationTransaction } from '@/application/application.repository.js';
import {
  isValidApplicationScheduleDates,
  startOfSeoulDay,
} from '@/application/application-schedule-date.js';
import { CertificationService } from '@/certification/certification.service.js';
import { AppError, ErrorCode } from '@/common/app-error.js';
import { DB, type Db } from '@/db/db.module.js';
import {
  UPCOMING_INCLUDES_CLOSED,
  UPCOMING_SCHEDULE_LIMIT,
} from './dashboard-policy.js';
import {
  createScheduleSchema,
  parseScheduleInput,
  scheduleValidationError,
  updateScheduleSchema,
} from './schedule-input.js';
import type {
  CreateScheduleInput,
  ScheduleFilterInput,
  UpdateScheduleInput,
} from './schedule.model.js';
import {
  ScheduleRepository,
  type ScheduleRow,
  type ScheduleWithJob,
} from './schedule.repository.js';

function assertRange(from?: Date, to?: Date): void {
  if (from && to && from > to) {
    throw scheduleValidationError({
      to: '조회 종료 일시는 시작 일시보다 빠를 수 없습니다.',
    });
  }
}

@Injectable()
export class ScheduleService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly repo: ScheduleRepository,
    private readonly applications: ApplicationService,
    private readonly certifications: CertificationService,
  ) {}

  async getSchedules(
    userId: string,
    filter: ScheduleFilterInput = {},
  ): Promise<ScheduleWithJob[]> {
    const applicationId = filter.applicationId ?? undefined;
    const from = filter.from ?? undefined;
    const to = filter.to ?? undefined;
    assertRange(from, to);
    // Reports a foreign or deleted application instead of an empty list.
    if (applicationId) {
      await this.applications.getApplication(userId, applicationId);
    }
    return this.repo.findOwned(userId, {
      applicationId,
      from,
      to,
      dated: true,
      undated: !from && !to && (filter.includeUndecided ?? false),
      completed: filter.includeCompleted ?? true,
      closedApplications: true,
    });
  }

  // 확정 일정만 내보낸다(03_API_CONTRACT 4.4).
  async getExportSchedules(
    userId: string,
    filter: {
      scheduleId?: string;
      applicationId?: string;
      from?: Date;
      to?: Date;
    },
  ): Promise<ScheduleWithJob[]> {
    assertRange(filter.from, filter.to);
    if (filter.applicationId) {
      await this.applications.getApplication(userId, filter.applicationId);
    }
    const rows = await this.repo.findOwned(userId, {
      ...filter,
      dated: true,
      undated: false,
      completed: true,
      closedApplications: true,
    });
    // 일정 하나를 지정했는데 없으면 빈 파일 대신 사유를 알린다.
    if (filter.scheduleId && rows.length === 0) {
      if (
        !(await this.repo.findOwnedById(userId, filter.scheduleId)) &&
        (await this.repo.existsUndeletedById(filter.scheduleId))
      ) {
        throw new AppError(ErrorCode.FORBIDDEN, '일정에 접근할 수 없습니다.');
      }
      throw new AppError(
        ErrorCode.NOT_FOUND,
        '내보낼 일정을 찾을 수 없습니다.',
      );
    }
    return rows;
  }

  async getDashboardSummary(userId: string, now = new Date()) {
    const [
      applicationStats,
      upcomingSchedules,
      undecidedSchedules,
      expiringCertifications,
    ] = await Promise.all([
      this.applications.getApplicationStats(userId),
      this.repo.findOwned(userId, {
        from: startOfSeoulDay(now),
        dated: true,
        undated: false,
        completed: false,
        closedApplications: UPCOMING_INCLUDES_CLOSED,
        limit: UPCOMING_SCHEDULE_LIMIT,
      }),
      this.repo.findOwned(userId, {
        dated: false,
        undated: true,
        completed: false,
        closedApplications: true,
      }),
      this.certifications.getExpiringCertifications(userId),
    ]);
    return {
      applicationStats,
      upcomingSchedules,
      undecidedSchedules,
      expiringCertifications,
    };
  }

  createSchedule(
    userId: string,
    applicationId: string,
    input: CreateScheduleInput,
  ): Promise<ScheduleWithJob> {
    return this.db.transaction(
      async (tx) => {
        await this.applications.lockActiveApplication(
          tx,
          userId,
          applicationId,
        );
        const values = parseScheduleInput(createScheduleSchema, input);
        this.assertDates(values.scheduledAt ?? null, values.endsAt ?? null);
        const id = await this.repo.insert(tx, {
          ...values,
          applicationId,
          userId,
        });
        return this.reload(tx, userId, id);
      },
      { isolationLevel: 'read committed' },
    );
  }

  updateSchedule(
    userId: string,
    scheduleId: string,
    input: UpdateScheduleInput,
  ): Promise<ScheduleWithJob> {
    return this.db.transaction(
      async (tx) => {
        const current = await this.lockManualSchedule(tx, userId, scheduleId);
        const changes = parseScheduleInput(updateScheduleSchema, input);
        // Validate the pair that would be stored, not only the request.
        this.assertDates(
          changes.scheduledAt === undefined
            ? current.scheduledAt
            : changes.scheduledAt,
          changes.endsAt === undefined ? current.endsAt : changes.endsAt,
        );
        if (Object.values(changes).some((value) => value !== undefined)) {
          await this.repo.update(tx, scheduleId, changes);
        }
        return this.reload(tx, userId, scheduleId);
      },
      { isolationLevel: 'read committed' },
    );
  }

  deleteSchedule(userId: string, scheduleId: string): Promise<boolean> {
    return this.db.transaction(
      async (tx) => {
        await this.lockManualSchedule(tx, userId, scheduleId);
        await this.repo.delete(tx, scheduleId);
        return true;
      },
      { isolationLevel: 'read committed' },
    );
  }

  // Lock order: applications, then application_schedules (03_API_CONTRACT 6-9).
  private async lockManualSchedule(
    tx: ApplicationTransaction,
    userId: string,
    scheduleId: string,
  ): Promise<ScheduleRow> {
    const found = await this.repo.findOwnedById(userId, scheduleId, tx);
    if (!found) return this.denyAccess(tx, scheduleId);
    await this.applications.lockActiveApplication(
      tx,
      userId,
      found.applicationId,
    );
    const locked = await this.repo.lockById(tx, userId, scheduleId);
    if (!locked) return this.denyAccess(tx, scheduleId);
    // Automatic schedules follow the job posting's deadline: no direct edit,
    // completion or delete (contract 6-10).
    if (locked.isAutoGenerated) {
      const message = '자동 일정은 공고 수정에서 관리해 주세요.';
      throw scheduleValidationError({ id: message }, message);
    }
    return locked;
  }

  private async denyAccess(
    tx: ApplicationTransaction,
    scheduleId: string,
  ): Promise<never> {
    if (await this.repo.existsUndeletedById(scheduleId, tx)) {
      throw new AppError(ErrorCode.FORBIDDEN, '일정에 접근할 수 없습니다.');
    }
    throw new AppError(ErrorCode.NOT_FOUND, '일정을 찾을 수 없습니다.');
  }

  private assertDates(scheduledAt: Date | null, endsAt: Date | null): void {
    if (!isValidApplicationScheduleDates(scheduledAt, endsAt)) {
      throw scheduleValidationError({
        endsAt:
          scheduledAt === null
            ? '시작 일시 없이 종료 일시를 지정할 수 없습니다.'
            : '종료 일시는 시작 일시보다 빠를 수 없습니다.',
      });
    }
  }

  private async reload(
    tx: ApplicationTransaction,
    userId: string,
    scheduleId: string,
  ): Promise<ScheduleWithJob> {
    const row = await this.repo.findOwnedById(userId, scheduleId, tx);
    if (!row) {
      throw new AppError(ErrorCode.INTERNAL, '저장한 일정을 읽지 못했습니다.');
    }
    return row;
  }
}
