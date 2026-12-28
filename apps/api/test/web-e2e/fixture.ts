// 화면 E2E용 데이터와 Refresh Token을 만들고 지운다. 배포 코드에는 포함되지 않는다.
//   tsx test/web-e2e/fixture.ts create
//   tsx test/web-e2e/fixture.ts remove <userId>
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { z } from 'zod';
import * as schema from '../../src/db/schema/index.js';
import { testEnv } from '../test-env.js';

const connectionString = testEnv.TEST_DATABASE_URL;
if (!connectionString) throw new Error('TEST_DATABASE_URL is required');

const {
  applications,
  applicationStatusHistories,
  jobPostings,
  refreshTokens,
  users,
} = schema;
const pool = new Pool({ connectionString, connectionTimeoutMillis: 5000 });
const db = drizzle(pool, { schema });

async function create() {
  const userId = randomUUID();
  return db.transaction(async (tx) => {
    await tx.insert(users).values({
      id: userId,
      email: `${userId}@example.invalid`,
      nickname: 'E2E',
    });

    const added = [];
    // 검색 결과를 구분할 수 있도록 기업명이 다른 지원 건 두 개를 둔다.
    for (const companyName of ['가람테크', '누리소프트']) {
      const [job] = await tx
        .insert(jobPostings)
        .values({
          userId,
          companyName,
          positionTitle: `${companyName} 프론트엔드`,
          rawContent: 'E2E fixture',
        })
        .returning({ id: jobPostings.id });
      const [application] = await tx
        .insert(applications)
        .values({ userId, jobPostingId: job.id })
        .returning({ id: applications.id });
      await tx.insert(applicationStatusHistories).values({
        applicationId: application.id,
        sequenceNo: 1,
        toStatus: 'INTERESTED',
      });
      added.push({ id: application.id, companyName });
    }

    // 소셜 로그인만 건너뛴다. 화면은 이 토큰의 쿠키로 실제 로그인 갱신을 거친다.
    const refreshToken = randomBytes(32).toString('base64url');
    await tx.insert(refreshTokens).values({
      userId,
      familyId: randomUUID(),
      tokenHash: createHash('sha256').update(refreshToken).digest('hex'),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    return { userId, refreshToken, applications: added };
  });
}

async function remove(userId: string) {
  // 지원 이력과 일정은 지원 건 삭제 시 함께 지워진다.
  await db.transaction(async (tx) => {
    await tx.delete(applications).where(eq(applications.userId, userId));
    await tx.delete(jobPostings).where(eq(jobPostings.userId, userId));
    await tx.delete(refreshTokens).where(eq(refreshTokens.userId, userId));
    await tx.delete(users).where(eq(users.id, userId));
  });
}

const [command, userId] = process.argv.slice(2);
try {
  if (command === 'create')
    process.stdout.write(JSON.stringify(await create()));
  else if (command === 'remove') await remove(z.uuid().parse(userId));
  else throw new Error('usage: fixture.ts create | remove <userId>');
} finally {
  await pool.end();
}
