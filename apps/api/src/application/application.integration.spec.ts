import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool, type PoolClient } from 'pg';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { testEnv } from '../../test/test-env.js';
import type { Db } from '../db/db.module.js';
import * as schema from '../db/schema/index.js';
import type { ApplicationStatus } from './application-status.js';
import type {
  ApplicationRepository,
  ApplicationRow,
} from './application.repository.js';
import type { ApplicationService } from './application.service.js';

const connectionString = testEnv.TEST_DATABASE_URL;

// Opt in with an isolated loopback PostgreSQL database named zst57_test[_...].
// Migrations and fixtures are never applied to the application's DATABASE_URL.
describe.skipIf(!connectionString)(
  'APP repository and service (PostgreSQL)',
  () => {
    const {
      applications,
      applicationStatusHistories: histories,
      jobPostings,
      users,
    } = schema;
    const fixtureTime = new Date('2026-12-01T00:00:00Z');
    let observer: Pool;
    let poolA: Pool;
    let poolB: Pool;
    let db: Db;
    let repoA: ApplicationRepository;
    let serviceA: ApplicationService;
    let serviceB: ApplicationService;
    let pidA: number;
    let pidB: number;
    let ownerId: string;
    let strangerId: string;
    let applicationId: string;

    beforeAll(async () => {
      if (!connectionString) throw new Error('TEST_DATABASE_URL is required');
      const target = new URL(connectionString);

      vi.stubEnv('DATABASE_URL', connectionString);
      vi.stubEnv('NODE_ENV', 'test');
      vi.stubEnv('WEB_URL', 'http://127.0.0.1:3000');
      vi.stubEnv(
        'JWT_ACCESS_SECRET',
        'zst57-integration-test-only-secret-value',
      );
      const { ApplicationRepository } =
        await import('./application.repository.js');
      const { ApplicationService } = await import('./application.service.js');

      const config = {
        connectionString,
        connectionTimeoutMillis: 5000,
        idleTimeoutMillis: 0,
        statement_timeout: 15000,
      };
      observer = new Pool({ ...config, max: 2 });
      poolA = new Pool({ ...config, max: 1 });
      poolB = new Pool({ ...config, max: 1 });
      db = drizzle(observer, { schema });
      const database = await observer.query<{ name: string }>(
        'SELECT current_database() AS name',
      );
      expect(database.rows[0].name).toBe(target.pathname.slice(1));
      await migrate(db, {
        migrationsFolder: fileURLToPath(
          new URL('../../drizzle/', import.meta.url),
        ),
      });

      const dbA = drizzle(poolA, { schema });
      const dbB = drizzle(poolB, { schema });
      repoA = new ApplicationRepository(dbA);
      serviceA = new ApplicationService(dbA, repoA);
      serviceB = new ApplicationService(dbB, new ApplicationRepository(dbB));
      pidA = (
        await poolA.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')
      ).rows[0].pid;
      pidB = (
        await poolB.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')
      ).rows[0].pid;
      expect(pidA).not.toBe(pidB);
    }, 30000);

    afterAll(async () => {
      await Promise.all([observer?.end(), poolA?.end(), poolB?.end()]);
      vi.unstubAllEnvs();
    });

    async function seedApplication(): Promise<string> {
      const [job] = await db
        .insert(jobPostings)
        .values({
          userId: ownerId,
          companyName: 'Fixture company',
          positionTitle: 'Fixture position',
          rawContent: 'Fixture only',
        })
        .returning({ id: jobPostings.id });
      const [application] = await db
        .insert(applications)
        .values({
          userId: ownerId,
          jobPostingId: job.id,
          notes: 'original notes',
          updatedAt: fixtureTime,
        })
        .returning({ id: applications.id });
      await db.insert(histories).values({
        applicationId: application.id,
        sequenceNo: 1,
        fromStatus: null,
        toStatus: 'INTERESTED',
        changedAt: fixtureTime,
      });
      return application.id;
    }

    beforeEach(async () => {
      ownerId = randomUUID();
      strangerId = randomUUID();
      await db.insert(users).values([
        { id: ownerId, email: `${ownerId}@example.invalid`, nickname: 'Owner' },
        {
          id: strangerId,
          email: `${strangerId}@example.invalid`,
          nickname: 'Stranger',
        },
      ]);
      applicationId = await seedApplication();
    });

    afterEach(async () => {
      // Remove only these fixture owners' data in FK order.
      await db
        .delete(applications)
        .where(inArray(applications.userId, [ownerId, strangerId]));
      await db
        .delete(jobPostings)
        .where(inArray(jobPostings.userId, [ownerId, strangerId]));
      await db.delete(users).where(inArray(users.id, [ownerId, strangerId]));
    });

    const readApplication = () =>
      serviceA.getApplication(ownerId, applicationId);
    const readHistories = () =>
      serviceA.getStatusHistories(ownerId, applicationId);
    const transition = (toStatus: ApplicationStatus, memo?: string | null) =>
      serviceA.transitionApplicationStatus(
        ownerId,
        applicationId,
        toStatus,
        memo,
      );

    it('returns the owner-scoped application and latest history from the repository', async () => {
      expect(
        await repoA.findOwnedUndeletedById(ownerId, applicationId),
      ).toMatchObject({
        id: applicationId,
        userId: ownerId,
        currentStatus: 'INTERESTED',
      });
      expect(
        await repoA.findOwnedUndeletedById(strangerId, applicationId),
      ).toBeUndefined();
      expect(await readApplication()).toMatchObject({
        id: applicationId,
        notes: 'original notes',
      });
      const latest = await db.transaction((tx) =>
        repoA.findLatestStatusHistory(tx, ownerId, applicationId),
      );
      expect(latest).toMatchObject({
        sequenceNo: 1,
        fromStatus: null,
        toStatus: 'INTERESTED',
      });
      expect(await readHistories()).toEqual([latest]);
    });

    it.each([
      {
        label: 'missing ID',
        missing: true,
        foreign: false,
        deleted: false,
        code: 'NOT_FOUND',
      },
      {
        label: 'another owner',
        missing: false,
        foreign: true,
        deleted: false,
        code: 'FORBIDDEN',
      },
      {
        label: 'deleted owner resource',
        missing: false,
        foreign: false,
        deleted: true,
        code: 'NOT_FOUND',
      },
      {
        label: 'deleted foreign resource',
        missing: false,
        foreign: true,
        deleted: true,
        code: 'NOT_FOUND',
      },
    ])(
      'denies $label for read, history, transition and notes',
      async ({ missing, foreign, deleted, code }) => {
        if (deleted)
          await db
            .update(applications)
            .set({ deletedAt: fixtureTime })
            .where(eq(applications.id, applicationId));
        const requestedId = missing ? randomUUID() : applicationId;
        const actor = foreign ? strangerId : ownerId;
        const expected = { extensions: { code } };
        await expect(
          serviceA.getApplication(actor, requestedId),
        ).rejects.toMatchObject(expected);
        await expect(
          serviceA.getStatusHistories(actor, requestedId),
        ).rejects.toMatchObject(expected);
        await expect(
          serviceA.transitionApplicationStatus(actor, requestedId, 'APPLIED'),
        ).rejects.toMatchObject(expected);
        await expect(
          serviceA.updateApplicationNotes(actor, requestedId, 'unauthorized'),
        ).rejects.toMatchObject(expected);
        const [stored] = await db
          .select()
          .from(applications)
          .where(eq(applications.id, applicationId));
        expect(stored).toMatchObject({
          currentStatus: 'INTERESTED',
          appliedAt: null,
          closedAt: null,
          notes: 'original notes',
        });
        expect(
          await db
            .select()
            .from(histories)
            .where(eq(histories.applicationId, applicationId)),
        ).toHaveLength(1);
      },
    );

    it('updates nullable application notes without adding status history', async () => {
      const changed = await serviceA.updateApplicationNotes(
        ownerId,
        applicationId,
        'new notes',
      );
      expect(changed.notes).toBe('new notes');
      expect(changed.updatedAt.getTime()).toBeGreaterThan(
        fixtureTime.getTime(),
      );
      expect(
        (await serviceA.updateApplicationNotes(ownerId, applicationId, ''))
          .notes,
      ).toBe('');
      expect(
        (await serviceA.updateApplicationNotes(ownerId, applicationId, null))
          .notes,
      ).toBeNull();
      expect((await readApplication()).notes).toBeNull();
      expect(await readHistories()).toHaveLength(1);
    });

    it('sets appliedAt on the first forward transition, retains it and appends history', async () => {
      const applied = await transition('APPLIED', 'first memo');
      expect(applied.appliedAt).toBeInstanceOf(Date);
      expect(applied.closedAt).toBeNull();
      expect(applied.notes).toBe('original notes');
      const interview = await transition('INTERVIEW');
      expect(interview.appliedAt).toEqual(applied.appliedAt);
      expect(interview.closedAt).toBeNull();
      const stored = await readHistories();
      expect(
        stored.map(({ sequenceNo, fromStatus, toStatus, memo }) => ({
          sequenceNo,
          fromStatus,
          toStatus,
          memo,
        })),
      ).toEqual([
        {
          sequenceNo: 3,
          fromStatus: 'APPLIED',
          toStatus: 'INTERVIEW',
          memo: null,
        },
        {
          sequenceNo: 2,
          fromStatus: 'INTERESTED',
          toStatus: 'APPLIED',
          memo: 'first memo',
        },
        { sequenceNo: 1, fromStatus: null, toStatus: 'INTERESTED', memo: null },
      ]);
      expect(stored[1].changedAt).toEqual(applied.appliedAt);
      expect(await readApplication()).toMatchObject({
        currentStatus: 'INTERVIEW',
        appliedAt: applied.appliedAt,
      });
    });

    it('sets appliedAt when skipping APPLIED and preserves an existing timestamp', async () => {
      const skipped = await transition('DOC_PASSED');
      expect(skipped.appliedAt).toBeInstanceOf(Date);
      expect((await transition('INTERVIEW')).appliedAt).toEqual(
        skipped.appliedAt,
      );
    });

    it.each([
      { from: 'DOC_PASSED', closed: 'ACCEPTED' },
      { from: 'APPLIED', closed: 'REJECTED' },
      { from: 'INTERESTED', closed: 'WITHDRAWN' },
    ] as const)(
      'closes $from → $closed and corrects only to the prior active state',
      async ({ from, closed }) => {
        if (from !== 'INTERESTED') await transition(from);
        const before = await readApplication();
        const closedRow = await transition(closed, 'closure memo');
        const closedHistories = await readHistories();
        expect(closedRow).toMatchObject({
          currentStatus: closed,
          appliedAt: before.appliedAt,
        });
        expect(closedRow.closedAt).toBeInstanceOf(Date);
        expect(closedHistories[0].changedAt).toEqual(closedRow.closedAt);
        expect(await readApplication()).toEqual(closedRow);
        await expect(
          serviceA.updateApplicationNotes(
            ownerId,
            applicationId,
            'closed edit',
          ),
        ).rejects.toMatchObject({ extensions: { code: 'APPLICATION_CLOSED' } });
        const corrected = await transition(from, 'correction memo');
        expect(corrected).toMatchObject({
          currentStatus: from,
          closedAt: null,
          appliedAt: before.appliedAt,
          notes: 'original notes',
        });
        const correctedHistories = await readHistories();
        expect(correctedHistories[0]).toMatchObject({
          sequenceNo: closedHistories[0].sequenceNo + 1,
          fromStatus: closed,
          toStatus: from,
          memo: 'correction memo',
        });
        expect(correctedHistories.slice(1)).toEqual(closedHistories);
        expect(
          (
            await serviceA.updateApplicationNotes(
              ownerId,
              applicationId,
              'reopened',
            )
          ).notes,
        ).toBe('reopened');
        expect(await readHistories()).toEqual(correctedHistories);
      },
    );

    it.each([
      { from: 'INTERESTED', to: 'INTERESTED' },
      { from: 'INTERESTED', to: 'REJECTED' },
      { from: 'INTERESTED', to: 'ACCEPTED' },
      { from: 'APPLIED', to: 'INTERESTED' },
      { from: 'APPLIED', to: 'ACCEPTED' },
      { from: 'INTERVIEW', to: 'DOC_PASSED' },
    ] as const)(
      'rejects invalid active transition $from → $to without mutation',
      async ({ from, to }) => {
        if (from !== 'INTERESTED') await transition(from);
        const before = await readApplication();
        const beforeHistories = await readHistories();
        await expect(transition(to)).rejects.toMatchObject({
          extensions: { code: 'INVALID_STATE_TRANSITION' },
        });
        expect(await readApplication()).toEqual(before);
        expect(await readHistories()).toEqual(beforeHistories);
      },
    );

    it('distinguishes an invalid closed correction without assigning an API code', async () => {
      await transition('APPLIED');
      await transition('INTERVIEW');
      await transition('REJECTED');
      const before = await readApplication();
      const beforeHistories = await readHistories();
      for (const target of ['APPLIED', 'REJECTED', 'ACCEPTED'] as const) {
        await expect(transition(target)).rejects.toMatchObject({
          name: 'ApplicationStateError',
          reason: 'INVALID_CLOSED_CORRECTION',
        });
      }
      expect(await readApplication()).toEqual(before);
      expect(await readHistories()).toEqual(beforeHistories);
    });

    it.each(['INTERESTED', 'WITHDRAWN'] as const)(
      'rejects a missing latest history for %s without reconstructing it',
      async (current) => {
        if (current === 'WITHDRAWN') await transition(current);
        await db
          .delete(histories)
          .where(eq(histories.applicationId, applicationId));
        const before = await readApplication();
        expect(await readHistories()).toEqual([]);
        await expect(
          transition(current === 'INTERESTED' ? 'APPLIED' : 'INTERESTED'),
        ).rejects.toMatchObject({
          extensions: { code: 'INTERNAL_SERVER_ERROR' },
          message: '지원 건의 최신 상태 이력이 누락되었습니다.',
        });
        expect(await readApplication()).toEqual(before);
        expect(await readHistories()).toEqual([]);
      },
    );

    it('rejects a mismatched latest history even when an older correct closure exists', async () => {
      await transition('APPLIED');
      await transition('REJECTED');
      await db.insert(histories).values({
        applicationId,
        sequenceNo: 4,
        fromStatus: 'APPLIED',
        toStatus: 'INTERVIEW',
        changedAt: fixtureTime,
      });
      const before = await readApplication();
      const beforeHistories = await readHistories();
      await expect(transition('APPLIED')).rejects.toMatchObject({
        extensions: { code: 'INTERNAL_SERVER_ERROR' },
        message: '지원 건의 현재 상태와 최신 상태 이력이 일치하지 않습니다.',
      });
      expect(await readApplication()).toEqual(before);
      expect(await readHistories()).toEqual(beforeHistories);
    });

    it('rejects a mismatched latest active history before changing status', async () => {
      await db
        .update(histories)
        .set({ toStatus: 'APPLIED' })
        .where(eq(histories.applicationId, applicationId));
      await expect(transition('INTERVIEW')).rejects.toMatchObject({
        extensions: { code: 'INTERNAL_SERVER_ERROR' },
        message: '지원 건의 현재 상태와 최신 상태 이력이 일치하지 않습니다.',
      });
      expect((await readApplication()).currentStatus).toBe('INTERESTED');
      expect(await readHistories()).toHaveLength(1);
    });

    it('orders histories by sequence_no DESC despite equal timestamps and insertion order', async () => {
      await db.insert(histories).values([
        {
          applicationId,
          sequenceNo: 3,
          fromStatus: 'APPLIED',
          toStatus: 'INTERVIEW',
          changedAt: fixtureTime,
        },
        {
          applicationId,
          sequenceNo: 2,
          fromStatus: 'INTERESTED',
          toStatus: 'APPLIED',
          changedAt: fixtureTime,
        },
      ]);
      await db
        .update(applications)
        .set({ currentStatus: 'INTERVIEW', appliedAt: fixtureTime })
        .where(eq(applications.id, applicationId));
      const ordered = await readHistories();
      expect(ordered.map((row) => row.sequenceNo)).toEqual([3, 2, 1]);
      expect(
        ordered.every(
          (row) => row.changedAt.getTime() === fixtureTime.getTime(),
        ),
      ).toBe(true);
      await transition('ACCEPTED');
      expect((await readHistories()).map((row) => row.sequenceNo)).toEqual([
        4, 3, 2, 1,
      ]);
    });

    it('allocates history sequences independently for each application', async () => {
      const anotherId = await seedApplication();
      await transition('APPLIED');
      await transition('INTERVIEW');
      await serviceB.transitionApplicationStatus(
        ownerId,
        anotherId,
        'DOC_PASSED',
      );
      expect((await readHistories()).map((row) => row.sequenceNo)).toEqual([
        3, 2, 1,
      ]);
      expect(
        (await serviceB.getStatusHistories(ownerId, anotherId)).map(
          (row) => row.sequenceNo,
        ),
      ).toEqual([2, 1]);
    });

    it('rolls back status and appliedAt when the real history INSERT fails', async () => {
      await db
        .update(histories)
        .set({ sequenceNo: 2147483647 })
        .where(eq(histories.applicationId, applicationId));
      const before = await readApplication();
      const beforeHistories = await readHistories();
      await expect(transition('APPLIED')).rejects.toMatchObject({
        cause: { code: '22003' },
      });
      expect(await readApplication()).toEqual(before);
      expect(await readHistories()).toEqual(beforeHistories);
    });

    it('reports INTERNAL when the locked status update returns no row', async () => {
      const before = await readApplication();
      const beforeHistories = await readHistories();
      const update = vi
        .spyOn(repoA, 'updateStatus')
        .mockResolvedValueOnce(undefined);
      try {
        await expect(transition('APPLIED')).rejects.toMatchObject({
          extensions: { code: 'INTERNAL_SERVER_ERROR' },
          message: '행 잠금 이후 지원 상태를 갱신하지 못했습니다.',
        });
        expect(update).toHaveBeenCalledOnce();
        expect(await readApplication()).toEqual(before);
        expect(await readHistories()).toEqual(beforeHistories);
      } finally {
        update.mockRestore();
      }
    });

    it('reports INTERNAL when the locked notes update returns no row', async () => {
      const before = await readApplication();
      const beforeHistories = await readHistories();
      const update = vi
        .spyOn(repoA, 'updateNotes')
        .mockResolvedValueOnce(undefined);
      try {
        await expect(
          serviceA.updateApplicationNotes(ownerId, applicationId, 'new notes'),
        ).rejects.toMatchObject({
          extensions: { code: 'INTERNAL_SERVER_ERROR' },
          message: '행 잠금 이후 지원 건 메모를 갱신하지 못했습니다.',
        });
        expect(update).toHaveBeenCalledOnce();
        expect(await readApplication()).toEqual(before);
        expect(await readHistories()).toEqual(beforeHistories);
      } finally {
        update.mockRestore();
      }
    });

    it('rolls back closedAt and status on a history INSERT database error', async () => {
      await transition('APPLIED');
      const before = await readApplication();
      const beforeHistories = await readHistories();
      await expect(
        transition('REJECTED', 'bad\u0000memo'),
      ).rejects.toMatchObject({ cause: { code: '22021' } });
      expect(await readApplication()).toEqual(before);
      expect(await readHistories()).toEqual(beforeHistories);
    });

    it('rolls back a closed-state correction when its history INSERT fails', async () => {
      await transition('APPLIED');
      await transition('REJECTED');
      const before = await readApplication();
      const beforeHistories = await readHistories();
      await expect(
        transition('APPLIED', 'bad\u0000memo'),
      ).rejects.toMatchObject({ cause: { code: '22021' } });
      expect(await readApplication()).toEqual(before);
      expect(await readHistories()).toEqual(beforeHistories);
    });

    async function insertJobPosting(
      tx: Parameters<Parameters<Db['transaction']>[0]>[0],
    ): Promise<string> {
      const [job] = await tx
        .insert(jobPostings)
        .values({
          userId: ownerId,
          companyName: 'Fixture company',
          positionTitle: 'Fixture position',
          rawContent: 'Fixture only',
        })
        .returning({ id: jobPostings.id });
      return job.id;
    }

    const softDelete = (actor = ownerId) =>
      db.transaction((tx) =>
        serviceA.softDeleteApplication(tx, actor, applicationId),
      );

    it('creates an INTERESTED application with its first history in the caller tx', async () => {
      const created = await db.transaction(async (tx) =>
        serviceA.createApplication(tx, ownerId, await insertJobPosting(tx)),
      );
      expect(created).toMatchObject({
        userId: ownerId,
        currentStatus: 'INTERESTED',
        appliedAt: null,
        closedAt: null,
        deletedAt: null,
      });
      expect(await serviceA.getStatusHistories(ownerId, created.id)).toEqual([
        expect.objectContaining({
          sequenceNo: 1,
          fromStatus: null,
          toStatus: 'INTERESTED',
          memo: null,
        }),
      ]);
    });

    it('leaves nothing behind when the caller rolls back after creating', async () => {
      let jobPostingId = '';
      await expect(
        db.transaction(async (tx) => {
          jobPostingId = await insertJobPosting(tx);
          await serviceA.createApplication(tx, ownerId, jobPostingId);
          throw new Error('later step failed');
        }),
      ).rejects.toThrow('later step failed');
      expect(
        await db
          .select()
          .from(applications)
          .where(eq(applications.jobPostingId, jobPostingId)),
      ).toEqual([]);
      expect(await serviceA.getApplications(ownerId)).toHaveLength(1);
    });

    it('rejects a second application for the same job posting', async () => {
      const { jobPostingId } = await readApplication();
      await expect(
        db.transaction((tx) =>
          serviceA.createApplication(tx, ownerId, jobPostingId),
        ),
      ).rejects.toMatchObject({ cause: { code: '23505' } });
    });

    it.each(['INTERESTED', 'WITHDRAWN'] as const)(
      'soft deletes a %s application, keeping its rows but blocking access',
      async (current) => {
        if (current !== 'INTERESTED') await transition(current);
        const storedHistories = await readHistories();
        expect((await softDelete()).deletedAt).toBeInstanceOf(Date);
        const notFound = { extensions: { code: 'NOT_FOUND' } };
        await expect(readApplication()).rejects.toMatchObject(notFound);
        await expect(readHistories()).rejects.toMatchObject(notFound);
        await expect(softDelete()).rejects.toMatchObject(notFound);
        expect(await serviceA.getApplications(ownerId)).toEqual([]);
        expect((await serviceA.getApplicationStats(ownerId)).totalCount).toBe(
          0,
        );
        expect(
          await db
            .select()
            .from(histories)
            .where(eq(histories.applicationId, applicationId)),
        ).toHaveLength(storedHistories.length);
      },
    );

    it('rolls back the soft delete when the caller fails afterwards', async () => {
      await expect(
        db.transaction(async (tx) => {
          await serviceA.softDeleteApplication(tx, ownerId, applicationId);
          throw new Error('job posting delete failed');
        }),
      ).rejects.toThrow('job posting delete failed');
      expect((await readApplication()).deletedAt).toBeNull();
    });

    it('does not let another user delete or lock the application', async () => {
      const { jobPostingId } = await readApplication();
      const forbidden = { extensions: { code: 'FORBIDDEN' } };
      await expect(softDelete(strangerId)).rejects.toMatchObject(forbidden);
      await expect(
        db.transaction((tx) =>
          serviceA.lockApplicationByJobPostingId(tx, strangerId, jobPostingId),
        ),
      ).rejects.toMatchObject(forbidden);
      expect((await readApplication()).deletedAt).toBeNull();
    });

    it('locks by job posting, including closed applications', async () => {
      const closed = await transition('WITHDRAWN');
      const lock = (jobPostingId: string) =>
        db.transaction((tx) =>
          serviceA.lockApplicationByJobPostingId(tx, ownerId, jobPostingId),
        );
      expect(await lock(closed.jobPostingId)).toEqual(closed);
      const notFound = { extensions: { code: 'NOT_FOUND' } };
      await expect(lock(randomUUID())).rejects.toMatchObject(notFound);
      await softDelete();
      await expect(lock(closed.jobPostingId)).rejects.toMatchObject(notFound);
    });

    it('refuses to create for a foreign, deleted or missing job posting', async () => {
      const jobPostingId = await db.transaction(insertJobPosting);
      const create = (actor: string, postingId = jobPostingId) =>
        db.transaction((tx) =>
          serviceA.createApplication(tx, actor, postingId),
        );
      const notFound = { extensions: { code: 'NOT_FOUND' } };
      await expect(create(strangerId)).rejects.toMatchObject({
        extensions: { code: 'FORBIDDEN' },
      });
      await expect(create(ownerId, randomUUID())).rejects.toMatchObject(
        notFound,
      );
      await db
        .update(jobPostings)
        .set({ deletedAt: fixtureTime })
        .where(eq(jobPostings.id, jobPostingId));
      await expect(create(ownerId)).rejects.toMatchObject(notFound);
      expect(
        await db
          .select()
          .from(applications)
          .where(eq(applications.jobPostingId, jobPostingId)),
      ).toEqual([]);
    });

    it('locks a closed application for the closed-state exceptions', async () => {
      const closed = await transition('WITHDRAWN');
      const lock = (actor: string) =>
        db.transaction((tx) =>
          serviceA.lockApplication(tx, actor, applicationId),
        );
      expect(await lock(ownerId)).toEqual(closed);
      await expect(
        db.transaction((tx) =>
          serviceA.lockActiveApplication(tx, ownerId, applicationId),
        ),
      ).rejects.toMatchObject({ extensions: { code: 'APPLICATION_CLOSED' } });
      await expect(lock(strangerId)).rejects.toMatchObject({
        extensions: { code: 'FORBIDDEN' },
      });
      await softDelete();
      await expect(lock(ownerId)).rejects.toMatchObject({
        extensions: { code: 'NOT_FOUND' },
      });
    });

    describe('automatic deadline schedule', () => {
      const { applicationSchedules: schedules } = schema;
      const DEADLINE = new Date('2026-12-31T14:59:00Z');
      const LATER = new Date('2027-01-15T14:59:00Z');
      let jobPostingId: string;

      beforeEach(async () => {
        ({ jobPostingId } = await readApplication());
      });

      const setDeadline = (deadlineAt: Date | null, id = jobPostingId) =>
        db
          .update(jobPostings)
          .set({ deadlineAt })
          .where(eq(jobPostings.id, id));
      const sync = (actor = ownerId) =>
        db.transaction((tx) =>
          serviceA.syncDeadlineSchedule(tx, actor, jobPostingId),
        );
      const readSchedules = (id = applicationId) =>
        db.select().from(schedules).where(eq(schedules.applicationId, id));

      it('is created with the application only when the posting has a deadline', async () => {
        const create = (deadlineAt: Date | null) =>
          db.transaction(async (tx) => {
            const id = await insertJobPosting(tx);
            await tx
              .update(jobPostings)
              .set({ deadlineAt })
              .where(eq(jobPostings.id, id));
            return serviceA.createApplication(tx, ownerId, id);
          });
        const dated = await create(DEADLINE);
        expect(await readSchedules(dated.id)).toEqual([
          expect.objectContaining({
            userId: ownerId,
            scheduleType: 'DOC_DEADLINE',
            title: '서류 마감',
            scheduledAt: DEADLINE,
            endsAt: null,
            isAutoGenerated: true,
            isCompleted: false,
          }),
        ]);
        expect(await readSchedules((await create(null)).id)).toEqual([]);
      });

      it('keeps the id on change and issues a new one after removal', async () => {
        await db.insert(schedules).values({
          applicationId,
          userId: ownerId,
          scheduleType: 'DOC_DEADLINE',
          title: 'manual',
          scheduledAt: DEADLINE,
        });
        const auto = async () =>
          (await readSchedules()).filter((row) => row.isAutoGenerated);

        await setDeadline(DEADLINE);
        await sync();
        const [first] = await auto();
        expect(first.scheduledAt).toEqual(DEADLINE);

        await sync();
        expect(await auto()).toEqual([first]);

        await setDeadline(LATER);
        await sync();
        expect(await auto()).toEqual([
          expect.objectContaining({ id: first.id, scheduledAt: LATER }),
        ]);

        await setDeadline(null);
        await sync();
        await sync();
        expect(await readSchedules()).toEqual([
          expect.objectContaining({ title: 'manual' }),
        ]);

        await setDeadline(LATER);
        await sync();
        const [recreated] = await auto();
        expect(recreated.id).not.toBe(first.id);
        expect(await readSchedules()).toHaveLength(2);
      });

      it('rolls back together with the posting update', async () => {
        await expect(
          db.transaction(async (tx) => {
            await serviceA.lockApplicationByJobPostingId(
              tx,
              ownerId,
              jobPostingId,
            );
            await tx
              .update(jobPostings)
              .set({ deadlineAt: DEADLINE })
              .where(eq(jobPostings.id, jobPostingId));
            await serviceA.syncDeadlineSchedule(tx, ownerId, jobPostingId);
            throw new Error('later step failed');
          }),
        ).rejects.toThrow('later step failed');
        expect(await readSchedules()).toEqual([]);
      });

      it('rejects other users, closed and deleted applications', async () => {
        await setDeadline(DEADLINE);
        await expect(sync(strangerId)).rejects.toMatchObject({
          extensions: { code: 'FORBIDDEN' },
        });
        await transition('WITHDRAWN');
        await expect(sync()).rejects.toMatchObject({
          extensions: { code: 'APPLICATION_CLOSED' },
        });
        await softDelete();
        await expect(sync()).rejects.toMatchObject({
          extensions: { code: 'NOT_FOUND' },
        });
        expect(await readSchedules()).toEqual([]);
      });
    });

    type PendingOperation = { pid: number; run: () => Promise<ApplicationRow> };

    // Hold the real row lock from a third backend and verify each service backend
    // is blocked before releasing it. No query, repository or transaction is mocked.
    async function runContended(
      operations: PendingOperation[],
      beforeRelease?: (holder: PoolClient) => Promise<void>,
    ): Promise<PromiseSettledResult<ApplicationRow>[]> {
      const holder = await observer.connect();
      const pending: Promise<PromiseSettledResult<ApplicationRow>>[] = [];
      let inTransaction = false;
      try {
        await holder.query('BEGIN');
        inTransaction = true;
        await holder.query(
          'SELECT id FROM applications WHERE id=$1 FOR UPDATE',
          [applicationId],
        );
        for (const operation of operations) {
          pending.push(
            operation.run().then(
              (value) => ({ status: 'fulfilled', value }),
              (reason: unknown) => ({ status: 'rejected', reason }),
            ),
          );
          await vi.waitFor(
            async () => {
              const result = await observer.query<{ blocked: boolean }>(
                'SELECT cardinality(pg_blocking_pids($1)) > 0 AS blocked',
                [operation.pid],
              );
              expect(result.rows[0].blocked).toBe(true);
            },
            { timeout: 5000, interval: 25 },
          );
        }
        await beforeRelease?.(holder);
        await holder.query('COMMIT');
        inTransaction = false;
        return await Promise.all(pending);
      } finally {
        if (inTransaction) await holder.query('ROLLBACK');
        holder.release();
        await Promise.all(pending);
      }
    }

    it('serializes concurrent identical transition requests without duplicate histories', async () => {
      const results = await runContended([
        { pid: pidA, run: () => transition('APPLIED') },
        {
          pid: pidB,
          run: () =>
            serviceB.transitionApplicationStatus(
              ownerId,
              applicationId,
              'APPLIED',
            ),
        },
      ]);
      expect(
        results.filter((result) => result.status === 'fulfilled'),
      ).toHaveLength(1);
      expect(
        results.find((result) => result.status === 'rejected'),
      ).toMatchObject({
        reason: { extensions: { code: 'INVALID_STATE_TRANSITION' } },
      });
      const stored = await readApplication();
      expect(stored).toMatchObject({
        currentStatus: 'APPLIED',
        appliedAt: expect.any(Date),
      });
      expect((await readHistories()).map((row) => row.sequenceNo)).toEqual([
        2, 1,
      ]);
    }, 20000);

    it('serializes two distinct valid transitions into consecutive histories', async () => {
      const results = await runContended(
        [
          { pid: pidA, run: () => transition('APPLIED') },
          {
            pid: pidB,
            run: () =>
              serviceB.transitionApplicationStatus(
                ownerId,
                applicationId,
                'INTERVIEW',
              ),
          },
        ],
        async (holder) => {
          // Require the second backend to be queued behind the first one before
          // the third backend releases its lock. This fixes the order under test.
          await vi.waitFor(
            async () => {
              const blockers = await holder.query<{ blockedByFirst: boolean }>(
                'SELECT $1 = ANY(pg_blocking_pids($2)) AS "blockedByFirst"',
                [pidA, pidB],
              );
              expect(blockers.rows[0].blockedByFirst).toBe(true);
            },
            { timeout: 5000, interval: 25 },
          );
        },
      );
      expect(results).toMatchObject([
        { status: 'fulfilled', value: { currentStatus: 'APPLIED' } },
        { status: 'fulfilled', value: { currentStatus: 'INTERVIEW' } },
      ]);
      const stored = await readHistories();
      expect(stored.map((row) => row.sequenceNo)).toEqual([3, 2, 1]);
      expect(stored[0]).toMatchObject({
        fromStatus: 'APPLIED',
        toStatus: 'INTERVIEW',
      });
      expect((await readApplication()).appliedAt).toEqual(stored[1].changedAt);
    }, 20000);

    it('rechecks current status and allocates from the committed latest sequence after waiting', async () => {
      const [result] = await runContended(
        [{ pid: pidA, run: () => transition('INTERVIEW') }],
        async (holder) => {
          await holder.query(
            "UPDATE applications SET current_status='APPLIED', applied_at=now() WHERE id=$1",
            [applicationId],
          );
          await holder.query(
            "INSERT INTO application_status_histories(application_id, sequence_no, from_status, to_status) VALUES ($1, 2, 'INTERESTED', 'APPLIED')",
            [applicationId],
          );
        },
      );
      expect(result).toMatchObject({
        status: 'fulfilled',
        value: { currentStatus: 'INTERVIEW' },
      });
      const stored = await readHistories();
      expect(stored.map((row) => row.sequenceNo)).toEqual([3, 2, 1]);
      expect(stored[0]).toMatchObject({
        fromStatus: 'APPLIED',
        toStatus: 'INTERVIEW',
      });
      expect((await readApplication()).appliedAt).toEqual(stored[1].changedAt);
    }, 15000);

    it('rechecks deletion and ownership after a blocked mutation', async () => {
      const [deleted] = await runContended(
        [{ pid: pidA, run: () => transition('APPLIED') }],
        async (holder) => {
          await holder.query(
            'UPDATE applications SET deleted_at=now() WHERE id=$1',
            [applicationId],
          );
        },
      );
      expect(deleted).toMatchObject({
        status: 'rejected',
        reason: { extensions: { code: 'NOT_FOUND' } },
      });
      const firstId = applicationId;
      applicationId = await seedApplication();
      const [reassigned] = await runContended(
        [
          {
            pid: pidA,
            run: () =>
              serviceA.updateApplicationNotes(
                ownerId,
                applicationId,
                'unauthorized',
              ),
          },
        ],
        async (holder) => {
          await holder.query('UPDATE applications SET user_id=$2 WHERE id=$1', [
            applicationId,
            strangerId,
          ]);
        },
      );
      expect(reassigned).toMatchObject({
        status: 'rejected',
        reason: { extensions: { code: 'FORBIDDEN' } },
      });
      const [stored] = await db
        .select()
        .from(applications)
        .where(eq(applications.id, applicationId));
      expect(stored.notes).toBe('original notes');
      expect(
        await db
          .select()
          .from(histories)
          .where(eq(histories.applicationId, firstId)),
      ).toHaveLength(1);
    }, 20000);

    it('serializes concurrent corrections and appends exactly one correction history', async () => {
      await transition('APPLIED');
      const closed = await transition('REJECTED');
      const beforeHistories = await readHistories();
      const results = await runContended([
        { pid: pidA, run: () => transition('APPLIED') },
        {
          pid: pidB,
          run: () =>
            serviceB.transitionApplicationStatus(
              ownerId,
              applicationId,
              'APPLIED',
            ),
        },
      ]);
      expect(
        results.filter((result) => result.status === 'fulfilled'),
      ).toHaveLength(1);
      expect(
        results.find((result) => result.status === 'rejected'),
      ).toMatchObject({
        reason: { extensions: { code: 'INVALID_STATE_TRANSITION' } },
      });
      expect(await readApplication()).toMatchObject({
        currentStatus: 'APPLIED',
        closedAt: null,
        appliedAt: closed.appliedAt,
      });
      const stored = await readHistories();
      expect(stored[0]).toMatchObject({
        sequenceNo: 4,
        fromStatus: 'REJECTED',
        toStatus: 'APPLIED',
      });
      expect(stored.slice(1)).toEqual(beforeHistories);
    }, 20000);

    it('preserves history and notes when correction and notes update contend for the same row', async () => {
      await transition('APPLIED');
      const closed = await transition('REJECTED');
      const beforeHistories = await readHistories();
      const [correction, notes] = await runContended([
        { pid: pidA, run: () => transition('APPLIED') },
        {
          pid: pidB,
          run: () =>
            serviceB.updateApplicationNotes(
              ownerId,
              applicationId,
              'concurrent notes',
            ),
        },
      ]);
      expect(correction).toMatchObject({ status: 'fulfilled' });
      const expectedNotes =
        notes.status === 'fulfilled' ? 'concurrent notes' : 'original notes';
      if (notes.status === 'rejected') {
        expect(notes.reason).toMatchObject({
          extensions: { code: 'APPLICATION_CLOSED' },
        });
      }
      expect(await readApplication()).toMatchObject({
        currentStatus: 'APPLIED',
        closedAt: null,
        appliedAt: closed.appliedAt,
        notes: expectedNotes,
      });
      const stored = await readHistories();
      expect(stored).toHaveLength(beforeHistories.length + 1);
      expect(stored.slice(1)).toEqual(beforeHistories);
    }, 20000);

    it('rejects a notes update that was queued before the row became closed', async () => {
      await transition('APPLIED');
      const [result] = await runContended(
        [
          {
            pid: pidA,
            run: () =>
              serviceA.updateApplicationNotes(
                ownerId,
                applicationId,
                'too late',
              ),
          },
        ],
        async (holder) => {
          await holder.query(
            "UPDATE applications SET current_status='REJECTED', closed_at=now() WHERE id=$1",
            [applicationId],
          );
          await holder.query(
            "INSERT INTO application_status_histories(application_id, sequence_no, from_status, to_status) VALUES ($1, 3, 'APPLIED', 'REJECTED')",
            [applicationId],
          );
        },
      );
      expect(result).toMatchObject({
        status: 'rejected',
        reason: { extensions: { code: 'APPLICATION_CLOSED' } },
      });
      expect(await readApplication()).toMatchObject({
        currentStatus: 'REJECTED',
        notes: 'original notes',
      });
      expect((await readHistories()).map((row) => row.sequenceNo)).toEqual([
        3, 2, 1,
      ]);
    }, 15000);
  },
);
