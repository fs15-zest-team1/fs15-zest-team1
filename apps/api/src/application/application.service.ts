import { Inject, Injectable } from '@nestjs/common';
import { AppError, ErrorCode } from '../common/app-error.js';
import { DB, type Db } from '../db/db.module.js';
import { canTransitionApplicationStatus } from './application-state-machine.js';
import {
  APPLICATION_STATUSES,
  isActiveApplicationStatus,
  isClosedApplicationStatus,
  type ApplicationStatus,
} from './application-status.js';
import {
  ApplicationRepository,
  type ApplicationListFilter,
  type ApplicationRow,
  type ApplicationStatusHistoryRow,
  type ApplicationTransaction,
  type ListedApplicationRow,
} from './application.repository.js';

const AUTO_DEADLINE_TITLE = '서류 마감';

// Internal reason; the API layer maps it to INVALID_STATE_TRANSITION.
export class ApplicationStateError extends Error {
  constructor(readonly reason: 'INVALID_CLOSED_CORRECTION') {
    super(reason);
    this.name = 'ApplicationStateError';
  }
}

@Injectable()
export class ApplicationService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly repo: ApplicationRepository,
  ) {}

  private async denyAccess(
    applicationId: string,
    tx?: ApplicationTransaction,
  ): Promise<never> {
    if (await this.repo.existsUndeletedById(applicationId, tx)) {
      throw new AppError(ErrorCode.FORBIDDEN, '지원 건에 접근할 수 없습니다.');
    }
    throw new AppError(ErrorCode.NOT_FOUND, '지원 건을 찾을 수 없습니다.');
  }

  private async requireApplication(
    userId: string,
    applicationId: string,
    tx?: ApplicationTransaction,
  ): Promise<ApplicationRow> {
    const application = await this.repo.findOwnedUndeletedById(
      userId,
      applicationId,
      tx,
    );
    if (!application) return this.denyAccess(applicationId, tx);
    return application;
  }

  private async requireJobPosting(
    tx: ApplicationTransaction,
    userId: string,
    jobPostingId: string,
  ): Promise<void> {
    if (await this.repo.hasOwnedUndeletedJobPosting(tx, userId, jobPostingId))
      return;
    if (await this.repo.existsUndeletedJobPosting(tx, jobPostingId)) {
      throw new AppError(ErrorCode.FORBIDDEN, '공고에 접근할 수 없습니다.');
    }
    throw new AppError(ErrorCode.NOT_FOUND, '공고를 찾을 수 없습니다.');
  }

  // Checks ownership and deletion but not the closed state. Outside this service
  // use it only for the closed-state exceptions of the contract (2.1), such as
  // finishing an interview; other changes go through lockActiveApplication.
  async lockApplication(
    tx: ApplicationTransaction,
    userId: string,
    applicationId: string,
  ): Promise<ApplicationRow> {
    await this.requireApplication(userId, applicationId, tx);
    // Under READ COMMITTED the lock query re-evaluates ownership, deletion and
    // the current row version once conflicting transactions release their locks.
    const application = await this.repo.lockOwnedUndeletedById(
      tx,
      userId,
      applicationId,
    );
    if (!application) return this.denyAccess(applicationId, tx);
    return application;
  }

  // For changes to an application's sub-resources: locks the parent row first and
  // re-checks ownership, deletion and the closed state inside the caller's tx.
  async lockActiveApplication(
    tx: ApplicationTransaction,
    userId: string,
    applicationId: string,
  ): Promise<ApplicationRow> {
    const application = await this.lockApplication(tx, userId, applicationId);
    if (isClosedApplicationStatus(application.currentStatus)) {
      throw new AppError(
        ErrorCode.APPLICATION_CLOSED,
        '종료된 지원 건은 변경할 수 없습니다.',
      );
    }
    return application;
  }

  // The functions below that take a tx are for the JOB–APP flows. The caller
  // opens the transaction (read committed) and owns commit and rollback.

  // JOB calls this right after inserting the user's own job posting. The
  // automatic deadline schedule is created here when the posting has one.
  async createApplication(
    tx: ApplicationTransaction,
    userId: string,
    jobPostingId: string,
  ): Promise<ApplicationRow> {
    await this.requireJobPosting(tx, userId, jobPostingId);
    const application = await this.repo.insertApplication(tx, {
      userId,
      jobPostingId,
    });
    await this.repo.insertStatusHistory(tx, {
      applicationId: application.id,
      sequenceNo: 1,
      fromStatus: null,
      toStatus: application.currentStatus,
    });
    await this.applyDeadline(tx, application, jobPostingId);
    return application;
  }

  // JOB calls this after updating a posting, in the same tx. It must have taken
  // lockApplicationByJobPostingId before locking the posting. Calling it when
  // the deadline did not change is safe.
  async syncDeadlineSchedule(
    tx: ApplicationTransaction,
    userId: string,
    jobPostingId: string,
  ): Promise<void> {
    const { id } = await this.lockApplicationByJobPostingId(
      tx,
      userId,
      jobPostingId,
    );
    const application = await this.lockActiveApplication(tx, userId, id);
    await this.applyDeadline(tx, application, jobPostingId);
  }

  // Makes the automatic schedule match job_postings.deadline_at. A changed
  // deadline keeps the schedule id; manual schedules are never touched.
  private async applyDeadline(
    tx: ApplicationTransaction,
    application: ApplicationRow,
    jobPostingId: string,
  ): Promise<void> {
    const posting = await this.repo.findJobPostingDeadline(
      tx,
      application.userId,
      jobPostingId,
    );
    if (!posting)
      throw new AppError(ErrorCode.NOT_FOUND, '공고를 찾을 수 없습니다.');
    const { deadlineAt } = posting;
    const current = await this.repo.lockAutoDeadlineSchedule(
      tx,
      application.id,
    );
    if (!deadlineAt) {
      if (current) await this.repo.deleteAutoDeadlineSchedule(tx, current.id);
    } else if (!current) {
      await this.repo.insertAutoDeadlineSchedule(tx, {
        applicationId: application.id,
        userId: application.userId,
        title: AUTO_DEADLINE_TITLE,
        scheduledAt: deadlineAt,
      });
    } else if (current.scheduledAt?.getTime() !== deadlineAt.getTime()) {
      await this.repo.updateAutoDeadlineSchedule(tx, current.id, deadlineAt);
    }
  }

  // For changes that start from a job posting. Call it before locking the
  // posting: the lock order is applications → job_postings. Closed applications
  // are returned too; use lockActiveApplication where they must be rejected.
  async lockApplicationByJobPostingId(
    tx: ApplicationTransaction,
    userId: string,
    jobPostingId: string,
  ): Promise<ApplicationRow> {
    const application = await this.repo.lockOwnedUndeletedByJobPostingId(
      tx,
      userId,
      jobPostingId,
    );
    if (application) return application;
    if (await this.repo.existsUndeletedByJobPostingId(jobPostingId, tx)) {
      throw new AppError(ErrorCode.FORBIDDEN, '지원 건에 접근할 수 없습니다.');
    }
    throw new AppError(ErrorCode.NOT_FOUND, '지원 건을 찾을 수 없습니다.');
  }

  // Soft delete only: histories, schedules and other child rows stay in the DB.
  // Closed applications may be deleted too (contract 2.1).
  // The linked job posting must be deleted in the same tx by the caller.
  async softDeleteApplication(
    tx: ApplicationTransaction,
    userId: string,
    applicationId: string,
  ): Promise<ApplicationRow> {
    await this.lockApplication(tx, userId, applicationId);
    const deleted = await this.repo.softDelete(tx, userId, applicationId);
    if (!deleted)
      throw new AppError(
        ErrorCode.INTERNAL,
        '행 잠금 이후 지원 건을 삭제하지 못했습니다.',
      );
    return deleted;
  }

  getApplication(
    userId: string,
    applicationId: string,
  ): Promise<ApplicationRow> {
    return this.requireApplication(userId, applicationId);
  }

  getApplications(
    userId: string,
    filter?: ApplicationListFilter,
  ): Promise<ListedApplicationRow[]> {
    return this.repo.findOwnedUndeleted(userId, filter);
  }

  // Counts every undeleted application, independent of any list filter.
  async getApplicationStats(userId: string) {
    const rows = await this.repo.countOwnedUndeletedByStatus(userId);
    const byStatus = APPLICATION_STATUSES.map((status) => ({
      status,
      count: rows.find((row) => row.status === status)?.count ?? 0,
    }));
    const sum = (include: (status: ApplicationStatus) => boolean) =>
      byStatus.reduce(
        (total, item) => total + (include(item.status) ? item.count : 0),
        0,
      );
    return {
      totalCount: sum(() => true),
      activeCount: sum(isActiveApplicationStatus),
      closedCount: sum(isClosedApplicationStatus),
      byStatus,
    };
  }

  async getStatusHistories(
    userId: string,
    applicationId: string,
  ): Promise<ApplicationStatusHistoryRow[]> {
    const histories = await this.repo.findStatusHistories(
      userId,
      applicationId,
    );
    if (histories === undefined) return this.denyAccess(applicationId);
    return histories;
  }

  transitionApplicationStatus(
    userId: string,
    applicationId: string,
    toStatus: ApplicationStatus,
    memo: string | null = null,
  ): Promise<ApplicationRow> {
    return this.db.transaction(
      async (tx) => {
        const application = await this.lockApplication(
          tx,
          userId,
          applicationId,
        );
        const latest = await this.repo.findLatestStatusHistory(
          tx,
          userId,
          applicationId,
        );
        if (!latest)
          throw new AppError(
            ErrorCode.INTERNAL,
            '지원 건의 최신 상태 이력이 누락되었습니다.',
          );
        const fromStatus = application.currentStatus;
        if (latest.toStatus !== fromStatus) {
          throw new AppError(
            ErrorCode.INTERNAL,
            '지원 건의 현재 상태와 최신 상태 이력이 일치하지 않습니다.',
          );
        }

        const correctingClosed = isClosedApplicationStatus(fromStatus);
        if (!canTransitionApplicationStatus(fromStatus, toStatus, latest)) {
          if (correctingClosed) {
            throw new ApplicationStateError('INVALID_CLOSED_CORRECTION');
          }
          throw new AppError(
            ErrorCode.INVALID_STATE_TRANSITION,
            '허용되지 않는 지원 상태 변경입니다.',
          );
        }

        const updated = await this.repo.updateStatus(
          tx,
          userId,
          applicationId,
          {
            toStatus,
            initializeAppliedAt:
              !correctingClosed &&
              isActiveApplicationStatus(toStatus) &&
              toStatus !== 'INTERESTED',
            closedAt: correctingClosed
              ? 'clear'
              : isClosedApplicationStatus(toStatus)
                ? 'set'
                : 'preserve',
          },
        );
        if (!updated)
          throw new AppError(
            ErrorCode.INTERNAL,
            '행 잠금 이후 지원 상태를 갱신하지 못했습니다.',
          );

        await this.repo.insertStatusHistory(tx, {
          applicationId,
          sequenceNo: latest.sequenceNo + 1,
          fromStatus,
          toStatus,
          memo,
        });
        return updated;
      },
      { isolationLevel: 'read committed' },
    );
  }

  updateApplicationNotes(
    userId: string,
    applicationId: string,
    notes: string | null,
  ): Promise<ApplicationRow> {
    return this.db.transaction(
      async (tx) => {
        const application = await this.lockApplication(
          tx,
          userId,
          applicationId,
        );
        if (isClosedApplicationStatus(application.currentStatus)) {
          throw new AppError(
            ErrorCode.APPLICATION_CLOSED,
            '종료된 지원 건의 메모를 수정할 수 없습니다.',
          );
        }
        const updated = await this.repo.updateNotes(
          tx,
          userId,
          applicationId,
          notes,
        );
        if (!updated)
          throw new AppError(
            ErrorCode.INTERNAL,
            '행 잠금 이후 지원 건 메모를 갱신하지 못했습니다.',
          );
        return updated;
      },
      { isolationLevel: 'read committed' },
    );
  }
}
