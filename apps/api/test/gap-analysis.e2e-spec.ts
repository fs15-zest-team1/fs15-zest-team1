import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AI_CONSENT_VERSION, CompetencyAxisSchema } from '@zest/shared';
import { eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import request from 'supertest';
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
import type { AiService } from '../src/common/ai/ai.service.js';
import type { Db } from '../src/db/db.module.js';
import * as schema from '../src/db/schema/index.js';
import {
  gapResultFor,
  type GapResult,
} from '../src/gap-analysis/gap-analysis.js';
import { testEnv } from './test-env.js';

const connectionString = testEnv.TEST_DATABASE_URL;
const fields = `
  id applicationId overallFitScore isStale analysisInputHash analyzedAt updatedAt
  radarScores { axis requiredScore myScore }
  requirementChecks { requirementType requirementText isMet evidenceSummary relatedExperienceId defenseGuide }
  recommendedExperiences { experienceId matchScore reason experience { id title } }
`;
const read = `query ($id: ID!) {jobGapAnalysis(applicationId: $id) {${fields}}}`;
const run = `mutation ($id: ID!) {runJobGapAnalysis(applicationId: $id) {remainingAiQuota gapAnalysis {${fields}}}}`;

// Exercise the actual AppModule, APP locks, PostgreSQL and quota service.
// Substitute only the model response consumed by the shared test client.
describe.skipIf(!connectionString)('JOB-03 GraphQL contract', () => {
  const { applications, jobPostings, users, experiences } = schema;
  const owner = randomUUID(),
    other = randomUUID(),
    id = randomUUID(),
    job = randomUUID(),
    exp = randomUUID(),
    foreignExp = randomUUID(),
    tagId = randomUUID();
  let app: INestApplication, pool: Pool, db: Db, jwt: JwtService;
  let ai: AiService;
  const output = vi.fn<(content: string, system: string) => GapResult>();
  async function saved() {
    return db
      .select()
      .from(schema.jobGapAnalyses)
      .where(eq(schema.jobGapAnalyses.applicationId, id));
  }
  const sample: GapResult = {
    overallFitScore: 80,
    radarScores: CompetencyAxisSchema.options.map((axis) => ({
      axis,
      requiredScore: 80,
      myScore: 64,
    })),
    requirementChecks: [
      {
        requirementType: 'REQUIRED',
        requirementText: '검색 개선',
        isMet: true,
        evidenceSummary: '검색 성능을 개선함',
        relatedExperienceId: exp,
        defenseGuide: null,
      },
    ],
    recommendedExperiences: [
      { experienceId: exp, matchScore: 85, reason: '검색 개선' },
    ],
  };

  beforeAll(async () => {
    if (!connectionString) throw new Error('TEST_DATABASE_URL is required');
    vi.stubEnv('DATABASE_URL', connectionString);
    vi.stubEnv('WEB_URL', 'http://127.0.0.1:3000');
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-only');
    vi.stubEnv('JWT_ACCESS_SECRET', 'zst34-gap-isolated-test-secret-00000');
    pool = new Pool({ connectionString });
    db = drizzle(pool, { schema });
    await migrate(db, {
      migrationsFolder: fileURLToPath(new URL('../drizzle/', import.meta.url)),
    });
    const { AppModule } = await import('../src/app.module.js');
    const { DB } = await import('../src/db/db.module.js');
    const { AiService } = await import('../src/common/ai/ai.service.js');
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DB)
      .useValue(db)
      .compile();
    app = mod.createNestApplication();
    await app.init();
    jwt = app.get(JwtService);
    ai = app.get(AiService);
  }, 30000);
  beforeEach(async () => {
    const generate = ai.generate.bind(ai);
    vi.spyOn(ai, 'generate').mockImplementation((input) =>
      generate({
        ...input,
        mock: output(input.messages[0].content, input.system),
      }),
    );
    output.mockReset().mockReturnValue(sample);
    await db.insert(users).values(
      [owner, other].map((userId) => ({
        id: userId,
        email: userId + '@example.invalid',
        nickname: 'JOB',
        aiConsentAt: new Date(),
        aiConsentVersion: AI_CONSENT_VERSION,
      })),
    );
    await db.insert(jobPostings).values({
      id: job,
      userId: owner,
      companyName: '샘플',
      positionTitle: '개발자',
      rawContent: '개발자 모집',
      sourceUrl: 'https://example.invalid/job',
      mainTasks: ['검색 개선'],
    });
    await db
      .insert(applications)
      .values({ id, userId: owner, jobPostingId: job });
    await db.insert(experiences).values(
      [owner, other].map((userId) => ({
        id: userId === owner ? exp : foreignExp,
        sourceUrl: 'https://example.invalid/source',
        userId,
        title: '검색',
        situation: '상황',
        task: '문제',
        action: '작업',
        result: '결과',
      })),
    );
    await db
      .insert(schema.tags)
      .values({ id: tagId, name: tagId, axis: 'DATA_IMPACT' });
    await db.insert(schema.experienceTags).values({ experienceId: exp, tagId });
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    await db.delete(applications).where(eq(applications.userId, owner));
    await db.delete(jobPostings).where(eq(jobPostings.userId, owner));
    await db
      .delete(experiences)
      .where(inArray(experiences.userId, [owner, other]));
    await db.delete(schema.tags).where(eq(schema.tags.id, tagId));
    await db.delete(users).where(inArray(users.id, [owner, other]));
  });
  afterAll(async () => {
    await app?.close();
    await pool?.end();
    vi.unstubAllEnvs();
  });
  async function gql(
    query: string,
    sub: string = owner,
    role = 'USER',
    appId: string = id,
  ) {
    const call = request(app.getHttpServer()).post('/graphql');
    if (sub) call.set('Authorization', 'Bearer ' + jwt.sign({ sub, role }));
    return (await call.send({ query, variables: { id: appId } })).body;
  }
  async function usage() {
    const [row] = await db
      .select({ used: users.dailyAiQuotaUsed })
      .from(users)
      .where(eq(users.id, owner));
    return row.used;
  }
  it('면접 준비에서 미충족 요건 원문과 최신 여부를 재분석 없이 조회할 수 있다', async () => {
    const missing = '검색 API의 장애 복구 시나리오를 작성한 경험';
    output.mockReturnValueOnce({
      ...sample,
      requirementChecks: [
        ...sample.requirementChecks,
        {
          requirementType: 'PREFERRED',
          requirementText: missing,
          isMet: false,
          relatedExperienceId: null,
          evidenceSummary: '근거 부족',
          defenseGuide: '장애 상황의 대응 순서를 준비하세요.',
        },
      ],
    });
    await gql(run);
    const interview = `query ($id: ID!) {
      application(id: $id) {
        gapAnalysis { overallFitScore isStale requirementChecks { isMet requirementText } }
      }
    }`;
    const expected = {
      overallFitScore: sample.overallFitScore,
      isStale: false,
      requirementChecks: [
        {
          isMet: true,
          requirementText: sample.requirementChecks[0].requirementText,
        },
        { isMet: false, requirementText: missing },
      ],
    };
    expect((await gql(interview)).data.application.gapAnalysis).toEqual(
      expected,
    );
    await db
      .update(jobPostings)
      .set({ updatedAt: new Date('2031-01-02') })
      .where(eq(jobPostings.id, job));
    expect((await gql(interview)).data.application.gapAnalysis).toEqual({
      ...expected,
      isStale: true,
    });
    expect(output).toHaveBeenCalledTimes(1);
    expect(await usage()).toBe(1);
  });

  it('모델 키 미설정 시 호출과 한도 차감 없이 이전 결과를 보존한다', async () => {
    const key = 'ANTHROPIC_API_KEY';
    const { env } = await import('../src/env.js');
    await gql(run);
    const previous = await saved();
    const value = env[key];
    try {
      env[key] = undefined;
      expect((await gql(run)).errors[0].extensions.code).toBe(
        'AI_UPSTREAM_ERROR',
      );
      expect(output).toHaveBeenCalledTimes(1);
      expect(await usage()).toBe(1);
      expect(await saved()).toEqual(previous);
    } finally {
      env[key] = value;
    }
  });

  it('지원 목록의 분석 결과를 본인 지원 건별로 한 번에 읽는다', async () => {
    const { GapAnalysisRepository } =
      await import('../src/gap-analysis/gap-analysis.repository.js');
    const batch = vi.spyOn(app.get(GapAnalysisRepository), 'readSaved');
    const secondJob = randomUUID(),
      secondApp = randomUUID();
    await db.insert(jobPostings).values({
      id: secondJob,
      userId: owner,
      companyName: '두번째',
      positionTitle: '개발자',
      rawContent: '개발 공고',
    });
    await db
      .insert(applications)
      .values({ id: secondApp, userId: owner, jobPostingId: secondJob });
    await gql(run);
    const { ExperienceService } =
      await import('../src/experience/experience.service.js');
    const lookup = vi.spyOn(
      app.get(ExperienceService),
      'getOwnedExperiencesWithTags',
    );
    const response = await gql(
      'query { applications { id gapAnalysis { overallFitScore } } }',
    );
    expect(response.errors).toBeUndefined();
    expect(response.data.applications).toEqual(
      expect.arrayContaining([
        { id, gapAnalysis: { overallFitScore: 80 } },
        { id: secondApp, gapAnalysis: null },
      ]),
    );
    expect(batch).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      owner,
      expect.arrayContaining([id, secondApp]),
    );
    expect(lookup).toHaveBeenCalledExactlyOnceWith(
      owner,
      batch.mock.calls[0][0],
    );
    expect(await usage()).toBe(1);
  });

  it('지원 목록에서 공고 수정은 해당 건만, 경험 수정은 두 건 모두 재분석 대상으로 표시한다', async () => {
    const secondJob = randomUUID();
    const secondApp = randomUUID();
    await db.insert(jobPostings).values({
      id: secondJob,
      userId: owner,
      companyName: '두 번째 회사',
      positionTitle: '개발자',
      rawContent: '검색 서비스',
      mainTasks: ['검색 개선'],
    });
    await db
      .insert(applications)
      .values({ id: secondApp, userId: owner, jobPostingId: secondJob });
    await gql(run);
    await gql(run, owner, 'USER', secondApp);
    const { ExperienceService } =
      await import('../src/experience/experience.service.js');
    const lookup = vi.spyOn(
      app.get(ExperienceService),
      'getOwnedExperiencesWithTags',
    );
    const { CertificationService } =
      await import('../src/certification/certification.service.js');
    const specs = vi.spyOn(app.get(CertificationService), 'getCertifications');
    async function checkList(firstStale: boolean, secondStale: boolean) {
      lookup.mockClear();
      specs.mockClear();
      const result = await gql(
        'query { applications { id gapAnalysis { isStale } } }',
      );
      expect(result.data.applications).toEqual(
        expect.arrayContaining([
          { id, gapAnalysis: { isStale: firstStale } },
          { id: secondApp, gapAnalysis: { isStale: secondStale } },
        ]),
      );
      expect(lookup).toHaveBeenCalledTimes(1);
      expect(specs).toHaveBeenCalledExactlyOnceWith(owner);
    }
    await checkList(false, false);
    await db
      .update(jobPostings)
      .set({ updatedAt: new Date('2031-01-01') })
      .where(eq(jobPostings.id, secondJob));
    await checkList(false, true);
    await db
      .update(experiences)
      .set({ updatedAt: new Date('2031-02-01') })
      .where(eq(experiences.id, exp));
    await checkList(true, true);
    expect(output).toHaveBeenCalledTimes(2);
    expect(await usage()).toBe(2);
  });

  it('미실행은 null, 저장 후 조회는 추가 분석 없이 본인의 경험만 연결한다', async () => {
    const { ExperienceService } =
      await import('../src/experience/experience.service.js');
    const lookup = vi.spyOn(
      app.get(ExperienceService),
      'getOwnedExperiencesWithTags',
    );
    expect((await gql(read)).data).toEqual({ jobGapAnalysis: null });
    expect(lookup).not.toHaveBeenCalled();
    expect(output).not.toHaveBeenCalled();
    expect(await usage()).toBe(0);
    const result = await gql(run);
    expect(result.errors).toBeUndefined();
    expect(result.data.runJobGapAnalysis.remainingAiQuota).toBe(29);
    const view = (await gql(read)).data.jobGapAnalysis;
    expect(view).toMatchObject({
      isStale: false,
      recommendedExperiences: [{ experience: { id: exp } }],
    });
    expect(view).toMatchObject({ ...sample, applicationId: id });
    expect(view.analysisInputHash).toMatch(/^[0-9a-f]{64}$/);
    expect(view.radarScores).toHaveLength(6);
    expect(output).toHaveBeenCalledTimes(1);
    expect(
      JSON.parse(output.mock.calls[0][0]).experiences.map(
        (row: { id: string }) => row.id,
      ),
    ).toEqual([exp]);
  });
  it('공고 조회 직후 변경된 태그는 최초 분석에 섞지 않고 저장 후 변경을 감지한다', async () => {
    const { ExperienceService } =
      await import('../src/experience/experience.service.js');
    const service = app.get(ExperienceService);
    const lookup = service.getOwnedExperiencesWithTags.bind(service);
    vi.spyOn(service, 'getOwnedExperiencesWithTags').mockImplementationOnce(
      async (...args) => {
        await db
          .update(schema.tags)
          .set({ axis: 'DOMAIN_DESIGN' })
          .where(eq(schema.tags.id, tagId));
        return lookup(...args);
      },
    );

    const first = await gql(run);
    expect(first.errors).toBeUndefined();
    expect(JSON.parse(output.mock.calls[0][0]).experiences[0].tags).toEqual([
      { name: tagId, axis: 'DATA_IMPACT' },
    ]);
    expect(first.data.runJobGapAnalysis.gapAnalysis.isStale).toBe(true);
    expect((await gql(read)).data.jobGapAnalysis.isStale).toBe(true);
    expect(await usage()).toBe(1);
    expect((await gql(run)).data.runJobGapAnalysis.gapAnalysis.isStale).toBe(
      false,
    );
    expect(JSON.parse(output.mock.calls[1][0]).experiences[0].tags).toEqual([
      { name: tagId, axis: 'DOMAIN_DESIGN' },
    ]);
  });

  it('분석 도중 수정한 경험은 stale, 삭제한 경험은 추천에서 제외한다', async () => {
    const { GapAnalysisRepository } =
      await import('../src/gap-analysis/gap-analysis.repository.js');
    const repo = app.get(GapAnalysisRepository);
    const save = repo.save.bind(repo);
    vi.spyOn(repo, 'save').mockImplementationOnce(async (...args) => {
      await db
        .update(experiences)
        .set({ title: '수정', updatedAt: new Date('2031-02-01') })
        .where(eq(experiences.id, exp));
      return save(...args);
    });
    expect((await gql(run)).data.runJobGapAnalysis.gapAnalysis.isStale).toBe(
      true,
    );
    await db
      .update(experiences)
      .set({ deletedAt: new Date() })
      .where(eq(experiences.id, exp));
    expect((await gql(read)).data.jobGapAnalysis).toMatchObject({
      recommendedExperiences: [],
      requirementChecks: [{ relatedExperienceId: null }],
      isStale: true,
    });
    expect((await gql(run)).errors[0].extensions).toMatchObject({
      code: 'VALIDATION_ERROR',
      fieldErrors: { experiences: expect.any(String) },
    });
    expect(await usage()).toBe(1);
    expect(output).toHaveBeenCalledTimes(1);
  });
  it('종료 시 기존 결과 조회만 허용하고 정정은 자동 분석하지 않는다', async () => {
    await gql(run);
    await db
      .update(applications)
      .set({ currentStatus: 'WITHDRAWN', closedAt: new Date() })
      .where(eq(applications.id, id));
    expect((await gql(read)).data.jobGapAnalysis.overallFitScore).toBe(80);
    expect((await gql(run)).errors[0].extensions.code).toBe(
      'APPLICATION_CLOSED',
    );
    expect(await usage()).toBe(1);
    await db
      .update(applications)
      .set({ currentStatus: 'INTERESTED', closedAt: null })
      .where(eq(applications.id, id));
    expect((await gql(read)).data.jobGapAnalysis.isStale).toBe(false);
    expect(output).toHaveBeenCalledTimes(1);
  });
  it('비회원, 타인, 관리자와 삭제된 지원 건은 분석 전에 차단한다', async () => {
    for (const operation of [read, run]) {
      expect((await gql(operation, '')).errors[0].extensions.code).toBe(
        'UNAUTHENTICATED',
      );
      expect((await gql(operation, other)).errors[0].extensions.code).toBe(
        'FORBIDDEN',
      );
      expect(
        (await gql(operation, owner, 'ADMIN')).errors[0].extensions.code,
      ).toBe('FORBIDDEN');
    }
    await db
      .update(applications)
      .set({ deletedAt: new Date() })
      .where(eq(applications.id, id));
    for (const operation of [read, run])
      expect((await gql(operation)).errors[0].extensions.code).toBe(
        'NOT_FOUND',
      );
    expect(output).not.toHaveBeenCalled();
    expect(await usage()).toBe(0);
  });
  it('삭제된 공고는 이전 분석 결과가 있어도 조회와 재실행 모두 차단한다', async () => {
    await gql(run);
    await db
      .update(jobPostings)
      .set({ deletedAt: new Date() })
      .where(eq(jobPostings.id, job));
    for (const operation of [read, run]) {
      expect((await gql(operation)).errors[0].extensions.code).toBe(
        'NOT_FOUND',
      );
    }
    expect(await usage()).toBe(1);
  });
  it('동의 철회 이후에도 기존 결과는 무료로 조회하고 신규 실행은 거절한다', async () => {
    const initial = (await gql(run)).data.runJobGapAnalysis.gapAnalysis;
    await db
      .update(users)
      .set({ aiConsentAt: null, aiConsentVersion: null })
      .where(eq(users.id, owner));
    expect((await gql(run)).errors[0].extensions.code).toBe(
      'AI_CONSENT_REQUIRED',
    );
    expect((await gql(read)).data.jobGapAnalysis).toEqual(initial);
    expect(await usage()).toBe(1);
  });
  it('마지막 한도 1회는 동시 요청 중 한 번만 성공한다', async () => {
    await db
      .update(users)
      .set({ dailyAiQuotaLimit: 1 })
      .where(eq(users.id, owner));
    const results = await Promise.all([gql(run), gql(run)]);
    expect(
      results.filter(
        (result) => result.data?.runJobGapAnalysis?.remainingAiQuota === 0,
      ),
    ).toHaveLength(1);
    expect(
      results.filter(
        (result) => result.errors?.[0]?.extensions.code === 'AI_QUOTA_EXCEEDED',
      ),
    ).toHaveLength(1);
    expect(await usage()).toBe(1);
  });
  it('분석 중 스펙이 바뀌면 최초 입력의 해시를 보존하고 자동으로 재실행하지 않는다', async () => {
    const { CertificationService } =
      await import('../src/certification/certification.service.js');
    const specs = app.get(CertificationService);
    const cert = await specs.createCertification(owner, {
      name: '데이터 분석',
      scoreOrGrade: '2급',
    });
    const { GapAnalyzer } = await import('../src/gap-analysis/gap-analyzer.js');
    const analyzer = app.get(GapAnalyzer);
    const generate = analyzer.generate.bind(analyzer);
    vi.spyOn(analyzer, 'generate').mockImplementationOnce(async (...args) => {
      const result = await generate(...args);
      await specs.updateCertification(owner, cert.id, { scoreOrGrade: '1급' });
      return result;
    });

    const first = (await gql(run)).data.runJobGapAnalysis.gapAnalysis;
    expect(
      JSON.parse(output.mock.calls[0][0]).certifications[0].scoreOrGrade,
    ).toBe('2급');
    expect(first.isStale).toBe(true);
    expect((await gql(read)).data.jobGapAnalysis).toMatchObject({
      id: first.id,
      analysisInputHash: first.analysisInputHash,
      isStale: true,
    });
    expect(output).toHaveBeenCalledTimes(1);
    expect(await usage()).toBe(1);

    const next = (await gql(run)).data.runJobGapAnalysis.gapAnalysis;
    expect(
      JSON.parse(output.mock.calls[1][0]).certifications[0].scoreOrGrade,
    ).toBe('1급');
    expect(next).toMatchObject({ id: first.id, isStale: false });
    expect(next.analysisInputHash).not.toBe(first.analysisInputHash);
    expect(await usage()).toBe(2);
  });

  it('본인 스펙만 전송하고 추가·수정·삭제는 다시 분석해야 반영한다', async () => {
    const { certifications } = schema;
    const own = randomUUID();
    await gql(run);
    expect(JSON.parse(output.mock.calls[0][0]).certifications).toEqual([]);
    await db
      .insert(certifications)
      .values({ userId: other, name: '외부 스펙' });
    expect((await gql(read)).data.jobGapAnalysis.isStale).toBe(false);
    await db.insert(certifications).values({
      userId: owner,
      id: own,
      name: '검색 전문가',
      issuer: '테스트 기관',
      acquiredAt: '2025-03-01',
    });
    expect((await gql(read)).data.jobGapAnalysis.isStale).toBe(true);
    expect((await gql(run)).data.runJobGapAnalysis.gapAnalysis.isStale).toBe(
      false,
    );
    expect(JSON.parse(output.mock.calls[1][0]).certifications).toEqual([
      {
        name: '검색 전문가',
        issuer: '테스트 기관',
        acquiredAt: '2025-03-01',
        expiresAt: null,
        scoreOrGrade: null,
      },
    ]);
    await db
      .update(certifications)
      .set({ scoreOrGrade: '1급', updatedAt: new Date('2030-01-01T00:00:00Z') })
      .where(eq(certifications.id, own));
    expect((await gql(read)).data.jobGapAnalysis.isStale).toBe(true);
    expect((await gql(run)).data.runJobGapAnalysis.gapAnalysis.isStale).toBe(
      false,
    );
    expect(
      JSON.parse(output.mock.calls[2][0]).certifications[0].scoreOrGrade,
    ).toBe('1급');
    await db.delete(certifications).where(eq(certifications.id, own));
    expect((await gql(read)).data.jobGapAnalysis.isStale).toBe(true);
    expect((await gql(run)).data.runJobGapAnalysis.gapAnalysis.isStale).toBe(
      false,
    );
    expect(JSON.parse(output.mock.calls[3][0]).certifications).toEqual([]);
    expect(await usage()).toBe(4);
    expect(await saved()).toHaveLength(1);
  });

  it('태그가 없는 경험도 STAR 본문과 함께 분석·추천 대상에 포함한다', async () => {
    await db
      .delete(schema.experienceTags)
      .where(eq(schema.experienceTags.experienceId, exp));
    const response = await gql(run);
    expect(response.errors).toBeUndefined();
    expect(JSON.parse(output.mock.calls[0][0])).toMatchObject({
      experiences: [
        {
          id: exp,
          situation: '상황',
          task: '문제',
          action: '작업',
          result: '결과',
          tags: [],
        },
      ],
      certifications: [],
    });
    expect(output.mock.calls[0][1]).toContain('태그가 없어도');
    expect(
      response.data.runJobGapAnalysis.gapAnalysis.recommendedExperiences[0]
        .experience.id,
    ).toBe(exp);
  });

  it('연결되지 않은 표준 태그를 추가해도 기존 분석의 최신성을 유지한다', async () => {
    const unrelated = randomUUID();
    const before = (await gql(run)).data.runJobGapAnalysis.gapAnalysis;
    try {
      await db
        .insert(schema.tags)
        .values({ id: unrelated, name: unrelated, axis: 'DATA_IMPACT' });
      expect((await gql(read)).data.jobGapAnalysis).toMatchObject({
        analysisInputHash: before.analysisInputHash,
        isStale: false,
      });
      expect(await usage()).toBe(1);
    } finally {
      await db.delete(schema.tags).where(eq(schema.tags.id, unrelated));
    }
  });

  it('비활성화해도 기존 연결 태그와 축을 유지하고 축 변경은 감지한다', async () => {
    await gql(run);
    await db
      .update(schema.tags)
      .set({ isActive: false })
      .where(eq(schema.tags.id, tagId));
    expect((await gql(read)).data.jobGapAnalysis.isStale).toBe(false);
    await gql(run);
    expect(JSON.parse(output.mock.calls[1][0]).experiences).toMatchObject([
      { id: exp, tags: [{ name: tagId, axis: 'DATA_IMPACT' }] },
    ]);
    await db
      .update(schema.tags)
      .set({ axis: 'DOMAIN_DESIGN' })
      .where(eq(schema.tags.id, tagId));
    expect((await gql(read)).data.jobGapAnalysis.isStale).toBe(true);
    expect(output).toHaveBeenCalledTimes(2);
  });

  it('여러 경험의 공통 태그를 각각 유지하고 태그 없는 경험과 타인의 연결을 구분한다', async () => {
    const shared = randomUUID();
    const untagged = randomUUID();
    await db.insert(experiences).values(
      [shared, untagged].map((id) => ({
        id,
        userId: owner,
        title: '프로젝트',
        situation: '상황',
        task: '문제',
        action: '작업',
        result: '결과',
      })),
    );
    await db.insert(schema.experienceTags).values([
      { experienceId: shared, tagId },
      { experienceId: foreignExp, tagId },
    ]);
    const result = await gql(run);
    expect(result.errors).toBeUndefined();
    const evidence = JSON.parse(output.mock.calls[0][0]);
    const tags = [{ name: tagId, axis: 'DATA_IMPACT' }];
    expect(evidence.experiences).toHaveLength(3);
    expect(evidence.experiences).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: exp, tags }),
        expect.objectContaining({ id: shared, tags }),
        expect.objectContaining({ id: untagged, tags: [] }),
      ]),
    );
    await db
      .delete(schema.experienceTags)
      .where(eq(schema.experienceTags.experienceId, foreignExp));
    expect((await gql(read)).data.jobGapAnalysis.isStale).toBe(false);
    await db
      .delete(schema.experienceTags)
      .where(eq(schema.experienceTags.experienceId, shared));
    expect((await gql(read)).data.jobGapAnalysis.isStale).toBe(true);
    expect(await usage()).toBe(1);
  });

  it('KST 자정이 지나면 프롬프트의 기준일만 바뀌고 입력 해시는 유지된다', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-31T14:59:59Z'));
      const before = (await gql(run)).data.runJobGapAnalysis.gapAnalysis;
      vi.setSystemTime(new Date('2026-12-31T15:00:00Z'));
      expect((await gql(read)).data.jobGapAnalysis.isStale).toBe(false);
      const after = (await gql(run)).data.runJobGapAnalysis.gapAnalysis;
      expect(after.analysisInputHash).toBe(before.analysisInputHash);
      const [first, second] = output.mock.calls.map(([, system]) => system);
      expect(first).toContain('2026-12-31');
      expect(second).toContain('2027-01-01');
      expect(second).toContain('진행 중인 경험');
      expect(second).toContain('요건 충족의 근거로 사용하지 마세요');
    } finally {
      vi.useRealTimers();
    }
  });

  it('AI 입력에 내 경험과 연결 태그만 포함하고 계정과 원본 URL은 보내지 않는다', async () => {
    await gql(run);
    const evidence = JSON.parse(output.mock.calls[0][0]);
    expect(evidence.experiences).toMatchObject([
      { id: exp, tags: [{ name: tagId, axis: 'DATA_IMPACT' }] },
    ]);
    const body = JSON.stringify(evidence);
    for (const value of [
      owner,
      other,
      foreignExp,
      job,
      'example.invalid',
      'sourceMetadata',
      'clientRequestId',
    ]) {
      expect(body).not.toContain(value);
    }
    expect(await usage()).toBe(1);
  });
  it('동의 누락·버전 불일치·한도 초과 시 차감하거나 결과를 만들지 않는다', async () => {
    for (const consent of [
      { aiConsentAt: null },
      { aiConsentAt: new Date(), aiConsentVersion: 'old' },
    ]) {
      await db.update(users).set(consent).where(eq(users.id, owner));
      expect((await gql(run)).errors[0].extensions).toMatchObject({
        code: 'AI_CONSENT_REQUIRED',
        requiredVersion: AI_CONSENT_VERSION,
      });
    }
    expect(output).not.toHaveBeenCalled();
    await db
      .update(users)
      .set({ aiConsentVersion: AI_CONSENT_VERSION, dailyAiQuotaLimit: 0 })
      .where(eq(users.id, owner));
    expect((await gql(run)).errors[0].extensions.code).toBe(
      'AI_QUOTA_EXCEEDED',
    );
    expect(await usage()).toBe(0);
    expect(await saved()).toHaveLength(0);
  });
  it('잘못된 응답은 쿼터를 복구하고 마지막 정상 결과를 유지한다', async () => {
    await gql(run);
    const prior = await saved();
    const rec = sample.recommendedExperiences[0];
    for (const invalid of [
      { radarScores: Array(6).fill(sample.radarScores[0]) },
      {
        radarScores: sample.radarScores.map((axis) => ({
          ...axis,
          myScore: 101,
        })),
      },
      { recommendedExperiences: [rec, rec] },
      { recommendedExperiences: [{ ...rec, experienceId: foreignExp }] },
      {
        requirementChecks: [
          { ...sample.requirementChecks[0], relatedExperienceId: foreignExp },
        ],
      },
    ]) {
      output.mockReturnValueOnce({ ...sample, ...invalid });
      expect((await gql(run)).errors[0].extensions.code).toBe(
        'AI_UPSTREAM_ERROR',
      );
      expect(await saved()).toEqual(prior);
      expect(await usage()).toBe(1);
    }
  });
  it('공용 모델 응답 변환 후에도 입력 경험 검증이 적용된다', () => {
    const format = zodOutputFormat(gapResultFor([{ id: exp }]));
    const model = format.parse(JSON.stringify(sample));
    expect(model).not.toHaveProperty('overallFitScore');
    expect(model.radarScores).toEqual(sample.radarScores);
    expect(() =>
      format.parse(
        JSON.stringify({
          ...sample,
          recommendedExperiences: [
            { ...sample.recommendedExperiences[0], experienceId: foreignExp },
          ],
        }),
      ),
    ).toThrow();
  });
  it('초과 역량은 상한을 적용하고 무관한 축을 유지하며 서버에서 종합 점수를 반올림한다', async () => {
    output.mockReturnValueOnce({
      ...sample,
      overallFitScore: 99,
      radarScores: sample.radarScores.map(({ axis }, i) => ({
        axis,
        requiredScore: [40, 80, 0, 0, 0, 0][i],
        myScore: [100, 4, 90, 3, 4, 0][i],
      })),
    });
    const response = await gql(run);
    expect(response.data.runJobGapAnalysis.gapAnalysis.overallFitScore).toBe(
      37,
    );
    const [row] = await saved();
    expect(row.overallFitScore).toBe(37);
    expect(row.radarScores).toHaveLength(6);
    expect(row.radarScores[2]).toMatchObject({ requiredScore: 0, myScore: 0 });
  });

  it('정상 응답에서 요구 점수 합이 0이면 1회 차감하고 직전 결과를 유지한다', async () => {
    await gql(run);
    const prior = await saved();
    const usageBefore = await usage();
    output.mockReturnValueOnce({
      ...sample,
      radarScores: sample.radarScores.map((s) => ({ ...s, requiredScore: 0 })),
    });
    const response = await gql(run);
    expect(response.errors[0].extensions).toMatchObject({
      code: 'VALIDATION_ERROR',
      fieldErrors: { jobPosting: expect.stringContaining('보완') },
    });
    expect(response.data?.runJobGapAnalysis).toBeFalsy();
    expect(await saved()).toEqual(prior);
    expect(await usage()).toBe(usageBefore + 1);
    expect(output).toHaveBeenCalledTimes(2);
  });

  it('공고 변경과 태그 해제를 감지하고 명시적 재분석만 차감한다', async () => {
    await gql(run);
    await db
      .update(jobPostings)
      .set({ updatedAt: new Date('2031-03-02'), mainTasks: ['분석'] })
      .where(eq(jobPostings.id, job));
    expect((await gql(read)).data.jobGapAnalysis.isStale).toBe(true);
    output.mockReturnValueOnce({
      ...sample,
      radarScores: sample.radarScores.map((s) => ({
        ...s,
        requiredScore: 100,
        myScore: 65,
      })),
    });
    expect((await gql(run)).data.runJobGapAnalysis).toMatchObject({
      remainingAiQuota: 28,
      gapAnalysis: { overallFitScore: 65, isStale: false },
    });
    await db
      .delete(schema.experienceTags)
      .where(eq(schema.experienceTags.experienceId, exp));
    expect((await gql(read)).data.jobGapAnalysis.isStale).toBe(true);
    expect(await usage()).toBe(2);
  });

  it('같은 mutation에서 재분석 전후에 조회한 지원 건은 각각 해당 시점의 결과를 반환한다', async () => {
    await gql(run);
    output.mockReturnValueOnce({
      ...sample,
      radarScores: sample.radarScores.map((s) => ({ ...s, myScore: 40 })),
    });
    const response = await gql(`mutation ($id: ID!) {
      before: updateApplicationNotes(id: $id, notes: "before") { gapAnalysis { overallFitScore } }
      runJobGapAnalysis(applicationId: $id) { gapAnalysis { overallFitScore } }
      after: updateApplicationNotes(id: $id, notes: "after") { gapAnalysis { overallFitScore } }
    }`);
    expect(response.errors).toBeUndefined();
    expect(response.data.before.gapAnalysis.overallFitScore).toBe(80);
    expect(response.data.runJobGapAnalysis.gapAnalysis.overallFitScore).toBe(
      50,
    );
    expect(response.data.after.gapAnalysis.overallFitScore).toBe(50);
    expect(await usage()).toBe(2);
  });

  it('지원 상세와 목록에서 최신 결과를 제공하고 재실행 시 같은 행을 갱신한다', async () => {
    const nested = `query ($id:ID!){application(id:$id){gapAnalysis{${fields}}} applications {id gapAnalysis{id overallFitScore}}}`;
    const first = (await gql(run)).data.runJobGapAnalysis.gapAnalysis;
    output.mockReturnValueOnce({
      ...sample,
      radarScores: sample.radarScores.map((s) => ({
        ...s,
        requiredScore: 100,
        myScore: 55,
      })),
    });
    const second = (await gql(run)).data.runJobGapAnalysis.gapAnalysis;
    expect(second.id).toBe(first.id);
    expect(await saved()).toMatchObject([
      { id: first.id, overallFitScore: 55 },
    ]);
    const response = await gql(nested);
    expect(response.errors).toBeUndefined();
    expect(response.data.application.gapAnalysis).toEqual(second);
    expect(response.data.applications).toEqual([
      { id, gapAnalysis: { id: first.id, overallFitScore: 55 } },
    ]);
    expect(await usage()).toBe(2);
  });

  it.each(['WITHDRAWN', 'DELETED'])(
    'AI 정상 응답 후 저장 직전에 %s 상태가 되면 1회 차감과 기존 결과를 유지한다',
    async (state) => {
      await gql(run);
      const prior = await saved();
      const usageBefore = await usage();
      output.mockReturnValueOnce({
        ...sample,
        radarScores: sample.radarScores.map((s) => ({
          ...s,
          requiredScore: 100,
          myScore: 37,
        })),
      });
      const { GapAnalyzer } =
        await import('../src/gap-analysis/gap-analyzer.js');
      const analyzer = app.get(GapAnalyzer);
      const generate = analyzer.generate.bind(analyzer);
      vi.spyOn(analyzer, 'generate').mockImplementationOnce(async (...args) => {
        const result = await generate(...args);
        await db
          .update(applications)
          .set(
            state === 'DELETED'
              ? { deletedAt: new Date() }
              : { currentStatus: 'WITHDRAWN', closedAt: new Date() },
          )
          .where(eq(applications.id, id));
        return result;
      });
      const response = await gql(run);
      expect(response.data?.runJobGapAnalysis).toBeFalsy();
      expect(response.errors[0].extensions.code).toBe(
        state === 'DELETED' ? 'NOT_FOUND' : 'APPLICATION_CLOSED',
      );
      expect(await saved()).toEqual(prior);
      expect(output).toHaveBeenCalledTimes(2);
      expect(await usage()).toBe(usageBefore + 1);
      const after = await gql(read);
      if (state === 'DELETED') {
        expect(after.errors[0].extensions.code).toBe('NOT_FOUND');
      } else {
        expect(after.data.jobGapAnalysis.overallFitScore).toBe(
          sample.overallFitScore,
        );
      }
    },
  );
});
