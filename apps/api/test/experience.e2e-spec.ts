import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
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
import type { Db } from '@/db/db.module.js';
import * as schema from '@/db/schema/index.js';
import { testEnv } from './test-env.js';

const connectionString = testEnv.TEST_DATABASE_URL;

const EXPERIENCE_FIELDS = `
  id title roleTitle periodStart periodEnd isOngoing toolsAndSkills
  situation task action result sourceType sourceUrl citedCoverLetterCount isDeleted
  tags { isAiSuggested tag { id name isActive } }
`;

describe.skipIf(!connectionString)('Experience GraphQL API', () => {
  const { experiences, experienceTags, tags, users } = schema;
  let app: INestApplication;
  let pool: Pool;
  let db: Db;
  let ownerId: string;
  let strangerId: string;
  let token: string;
  let strangerToken: string;
  let activeTagId: string;
  let inactiveTagId: string;

  beforeAll(async () => {
    if (!connectionString) throw new Error('TEST_DATABASE_URL is required');
    vi.stubEnv('DATABASE_URL', connectionString);
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('WEB_URL', 'http://127.0.0.1:3000');
    vi.stubEnv('JWT_ACCESS_SECRET', 'zst58-api-test-only-secret-value-000');
    vi.stubEnv('GITHUB_PR_FETCH_LIMIT', '50');
    vi.stubEnv('GITHUB_ISSUE_FETCH_LIMIT', '50');

    pool = new Pool({ connectionString, connectionTimeoutMillis: 5000 });
    db = drizzle(pool, { schema });
    await migrate(db, {
      migrationsFolder: fileURLToPath(new URL('../drizzle/', import.meta.url)),
    });

    const { AppModule } = await import('@/app.module.js');
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  }, 30000);

  afterAll(async () => {
    await app?.close();
    await pool?.end();
    vi.unstubAllEnvs();
  });

  beforeEach(async () => {
    ownerId = randomUUID();
    strangerId = randomUUID();
    await db.insert(users).values(
      [ownerId, strangerId].map((id) => ({
        id,
        email: `${id}@example.invalid`,
        nickname: 'Fixture',
        aiConsentAt: new Date(),
        aiConsentVersion: 'v1',
      })),
    );
    const inserted = await db
      .insert(tags)
      .values([
        {
          name: `active-${ownerId.slice(0, 8)}`,
          axis: 'DOMAIN_DESIGN',
          isActive: true,
          displayOrder: 1,
        },
        {
          name: `inactive-${ownerId.slice(0, 8)}`,
          axis: 'COLLAB_COMM',
          isActive: false,
          displayOrder: 2,
        },
      ])
      .returning({ id: tags.id, isActive: tags.isActive });
    activeTagId = inserted.find((row) => row.isActive)!.id;
    inactiveTagId = inserted.find((row) => !row.isActive)!.id;

    const jwt = app.get(JwtService, { strict: false });
    token = jwt.sign({ sub: ownerId, role: 'USER' });
    strangerToken = jwt.sign({ sub: strangerId, role: 'USER' });
  });

  afterEach(async () => {
    const owners = [ownerId, strangerId];
    const owned = await db
      .select({ id: experiences.id })
      .from(experiences)
      .where(inArray(experiences.userId, owners));
    if (owned.length) {
      await db.delete(experienceTags).where(
        inArray(
          experienceTags.experienceId,
          owned.map((row) => row.id),
        ),
      );
    }
    await db.delete(experiences).where(inArray(experiences.userId, owners));
    await db.delete(tags).where(inArray(tags.id, [activeTagId, inactiveTagId]));
    await db.delete(users).where(inArray(users.id, owners));
  });

  async function gql(
    query: string,
    variables: Record<string, unknown> = {},
    bearer: string | null = token,
  ) {
    const req = request(app.getHttpServer()).post('/graphql');
    if (bearer) req.set('Authorization', `Bearer ${bearer}`);
    const res = await req.send({ query, variables });
    return res.body;
  }

  const errorCode = (body: { errors?: { extensions: { code: string } }[] }) =>
    body.errors?.[0]?.extensions.code;

  const createInput = () => ({
    title: '공통 폼 접근성 개선',
    roleTitle: '프론트엔드',
    periodStart: '2026-10-01',
    periodEnd: '2026-11-30',
    isOngoing: false,
    toolsAndSkills: ['React'],
    situation: '상황',
    task: '과제',
    action: '행동',
    result: '결과',
    tags: [{ tagId: activeTagId, isAiSuggested: false }],
  });

  it('creates, lists, updates and soft-deletes an owned experience', async () => {
    const created = await gql(
      `mutation ($input: CreateExperienceInput!) {
        createExperience(input: $input) { ${EXPERIENCE_FIELDS} }
      }`,
      { input: createInput() },
    );
    expect(created.errors).toBeUndefined();
    expect(created.data.createExperience).toMatchObject({
      title: '공통 폼 접근성 개선',
      sourceType: 'MANUAL',
      citedCoverLetterCount: 0,
      isDeleted: false,
    });
    const id = created.data.createExperience.id as string;

    const listed = await gql(
      `query ($filter: ExperienceFilterInput) {
        experiences(filter: $filter) { id title }
      }`,
      { filter: { query: '접근성', tagIds: [activeTagId] } },
    );
    expect(listed.data.experiences).toEqual([
      { id, title: '공통 폼 접근성 개선' },
    ]);

    const updated = await gql(
      `mutation ($id: ID!, $input: UpdateExperienceInput!) {
        updateExperience(id: $id, input: $input) { title tags { tag { id } } }
      }`,
      { id, input: { title: '수정된 경험', tags: [] } },
    );
    expect(updated.data.updateExperience).toMatchObject({
      title: '수정된 경험',
      tags: [],
    });

    const deleted = await gql(
      `mutation ($id: ID!) { deleteExperience(id: $id) }`,
      { id },
    );
    expect(deleted.data.deleteExperience).toBe(true);

    const missing = await gql(
      `query ($id: ID!) { experience(id: $id) { id } }`,
      {
        id,
      },
    );
    expect(errorCode(missing)).toBe('NOT_FOUND');
  });

  it('hides another user experience and rejects inactive new tags', async () => {
    const created = await gql(
      `mutation ($input: CreateExperienceInput!) {
        createExperience(input: $input) { id }
      }`,
      { input: createInput() },
    );
    const id = created.data.createExperience.id as string;

    const stranger = await gql(
      `query ($id: ID!) { experience(id: $id) { id } }`,
      { id },
      strangerToken,
    );
    expect(errorCode(stranger)).toBe('FORBIDDEN');

    const inactive = await gql(
      `mutation ($input: CreateExperienceInput!) {
        createExperience(input: $input) { id }
      }`,
      {
        input: {
          ...createInput(),
          tags: [{ tagId: inactiveTagId, isAiSuggested: false }],
        },
      },
    );
    expect(errorCode(inactive)).toBe('VALIDATION_ERROR');
  });

  it('rejects a non-calendar date and keeps unchanged tag mapping time', async () => {
    const invalidDate = await gql(
      `mutation ($input: CreateExperienceInput!) {
        createExperience(input: $input) { id }
      }`,
      { input: { ...createInput(), periodStart: '2026-02-31' } },
    );
    expect(errorCode(invalidDate)).toBe('VALIDATION_ERROR');

    const yearZero = await gql(
      `mutation ($input: CreateExperienceInput!) {
        createExperience(input: $input) { id }
      }`,
      { input: { ...createInput(), periodStart: '0000-01-01' } },
    );
    expect(errorCode(yearZero)).toBe('VALIDATION_ERROR');

    const created = await gql(
      `mutation ($input: CreateExperienceInput!) {
        createExperience(input: $input) { id tags { createdAt tag { id } } }
      }`,
      { input: createInput() },
    );
    const id = created.data.createExperience.id as string;
    const createdAt = created.data.createExperience.tags[0].createdAt as string;

    const updated = await gql(
      `mutation ($id: ID!, $input: UpdateExperienceInput!) {
        updateExperience(id: $id, input: $input) {
          title
          tags { createdAt tag { id } }
        }
      }`,
      {
        id,
        input: {
          title: '태그 유지 수정',
          tags: [{ tagId: activeTagId, isAiSuggested: false }],
        },
      },
    );
    expect(updated.errors).toBeUndefined();
    expect(updated.data.updateExperience).toMatchObject({
      title: '태그 유지 수정',
      tags: [{ createdAt, tag: { id: activeTagId } }],
    });
  });

  it('lists public active tags and suggests from the mock wrapper', async () => {
    const listed = await gql(`query { tags { id name isActive } }`, {}, null);
    expect(listed.errors).toBeUndefined();
    expect(
      listed.data.tags.some((tag: { id: string }) => tag.id === activeTagId),
    ).toBe(true);
    expect(
      listed.data.tags.some((tag: { id: string }) => tag.id === inactiveTagId),
    ).toBe(false);

    const suggested = await gql(
      `mutation ($input: SuggestExperienceTagsInput!) {
        suggestExperienceTags(input: $input) {
          remainingAiQuota
          suggestedTags { id isActive }
        }
      }`,
      {
        input: {
          title: '공통 폼 접근성 개선',
          toolsAndSkills: ['React'],
          situation: '상황',
          task: '과제',
          action: '행동',
          result: '결과',
        },
      },
    );
    expect(suggested.errors).toBeUndefined();
    expect(
      suggested.data.suggestExperienceTags.suggestedTags.every(
        (tag: { isActive: boolean }) => tag.isActive,
      ),
    ).toBe(true);
  });

  it('runs a star interview, saves with the token, and rejects forged tokens', async () => {
    const opening = await gql(
      `mutation ($input: StarInterviewChatInput!) {
        chatStarInterview(input: $input) {
          isComplete nextQuestion extractionToken remainingAiQuota
        }
      }`,
      { input: { messages: [] } },
    );
    expect(opening.errors).toBeUndefined();
    expect(opening.data.chatStarInterview.isComplete).toBe(false);
    expect(opening.data.chatStarInterview.nextQuestion).toBeTruthy();
    expect(opening.data.chatStarInterview.remainingAiQuota).toBe(30);

    const first = await gql(
      `mutation ($input: StarInterviewChatInput!) {
        chatStarInterview(input: $input) {
          isComplete nextQuestion remainingAiQuota
          draft { title situation task action result }
          extractionToken suggestedTags { id }
        }
      }`,
      {
        input: {
          messages: [
            {
              role: 'ASSISTANT',
              content: opening.data.chatStarInterview.nextQuestion,
            },
            { role: 'USER', content: '리뷰 기준이 빠져 누락이 생겼어요.' },
          ],
        },
      },
    );
    expect(first.errors).toBeUndefined();
    expect(first.data.chatStarInterview.isComplete).toBe(false);
    expect(first.data.chatStarInterview.remainingAiQuota).toBe(29);

    const second = await gql(
      `mutation ($input: StarInterviewChatInput!) {
        chatStarInterview(input: $input) {
          isComplete nextQuestion
        }
      }`,
      {
        input: {
          messages: [
            {
              role: 'ASSISTANT',
              content: opening.data.chatStarInterview.nextQuestion,
            },
            { role: 'USER', content: '리뷰 기준이 빠져 누락이 생겼어요.' },
            {
              role: 'ASSISTANT',
              content: first.data.chatStarInterview.nextQuestion,
            },
            {
              role: 'USER',
              content: '팀과 체크 기준을 문서로 정리해 누락을 줄였어요.',
            },
          ],
        },
      },
    );
    expect(second.errors).toBeUndefined();
    expect(second.data.chatStarInterview.isComplete).toBe(false);

    const completed = await gql(
      `mutation ($input: StarInterviewChatInput!) {
        chatStarInterview(input: $input) {
          isComplete
          draft { title roleTitle toolsAndSkills situation task action result }
          extractionToken
        }
      }`,
      {
        input: {
          forceGenerateDraft: true,
          messages: [
            {
              role: 'ASSISTANT',
              content: opening.data.chatStarInterview.nextQuestion,
            },
            { role: 'USER', content: '리뷰 기준이 빠져 누락이 생겼어요.' },
            {
              role: 'ASSISTANT',
              content: first.data.chatStarInterview.nextQuestion,
            },
            {
              role: 'USER',
              content: '팀과 체크 기준을 문서로 정리해 누락을 줄였어요.',
            },
          ],
        },
      },
    );
    expect(completed.errors).toBeUndefined();
    expect(completed.data.chatStarInterview.isComplete).toBe(true);
    const extractionToken = completed.data.chatStarInterview
      .extractionToken as string;
    const draft = completed.data.chatStarInterview.draft as {
      title: string;
      roleTitle: string | null;
      toolsAndSkills: string[];
      situation: string;
      task: string;
      action: string;
      result: string;
    };

    const saved = await gql(
      `mutation ($input: CreateExperienceInput!, $extractionToken: String) {
        createExperience(input: $input, extractionToken: $extractionToken) {
          sourceType title
        }
      }`,
      {
        extractionToken,
        input: {
          ...createInput(),
          title: draft.title,
          roleTitle: draft.roleTitle,
          toolsAndSkills: draft.toolsAndSkills,
          situation: draft.situation,
          task: draft.task,
          action: draft.action,
          result: draft.result,
        },
      },
    );
    expect(saved.errors).toBeUndefined();
    expect(saved.data.createExperience).toMatchObject({
      sourceType: 'INTERVIEW_CHAT',
      title: draft.title,
    });

    const forged = await gql(
      `mutation ($input: CreateExperienceInput!, $extractionToken: String) {
        createExperience(input: $input, extractionToken: $extractionToken) { id }
      }`,
      { input: createInput(), extractionToken: 'forged-token' },
    );
    expect(errorCode(forged)).toBe('VALIDATION_ERROR');

    const stolen = await gql(
      `mutation ($input: CreateExperienceInput!, $extractionToken: String) {
        createExperience(input: $input, extractionToken: $extractionToken) { id }
      }`,
      { input: createInput(), extractionToken },
      strangerToken,
    );
    expect(errorCode(stolen)).toBe('VALIDATION_ERROR');

    const meWithExtraction = await gql(
      `query { me { id } }`,
      {},
      extractionToken,
    );
    expect(errorCode(meWithExtraction)).toBe('UNAUTHENTICATED');

    const linked = await gql(
      `mutation ($input: CreateExperienceInput!) {
        createExperience(input: $input) { id }
      }`,
      {
        input: {
          ...createInput(),
          connectCoverLetterId: '11111111-1111-4111-8111-111111111111',
        },
      },
    );
    expect(errorCode(linked)).toBe('VALIDATION_ERROR');
  });

  it('extracts a public GitHub repo, flags duplicates, and saves with the token', async () => {
    await db
      .update(users)
      .set({ githubUsername: 'octocat' })
      .where(inArray(users.id, [ownerId]));

    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.includes('/repos/zest-demo/workspace-web/readme')) {
        return new Response('# Demo', { status: 200 });
      }
      if (url.includes('/repos/zest-demo/workspace-web')) {
        return new Response(
          JSON.stringify({
            private: false,
            description: 'demo',
            language: 'TypeScript',
            topics: [],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (url.includes('/search/issues') && url.includes('type%3Apr')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                number: 24,
                title: '오류 처리',
                body: '통합',
                pull_request: {},
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (url.includes('/search/issues')) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (url.includes('/repos/zest-demo/missing')) {
        return new Response(JSON.stringify({ message: 'Not Found' }), {
          status: 404,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response('{}', { status: 500 });
    });
    vi.stubGlobal('fetch', fetchMock);

    try {
      const extracted = await gql(
        `mutation ($input: ExtractGithubExperienceInput!) {
          extractGithubExperience(input: $input) {
            extractionToken
            isDuplicateRepo
            existingExperienceId
            remainingAiQuota
            sourceMetadata { githubAuthor isVerifiedOwner analyzedPrCount analyzedIssueCount }
            draft { title situation task action result }
            suggestedTags { id }
          }
        }`,
        {
          input: {
            repoUrl: 'https://github.com/zest-demo/workspace-web',
          },
        },
      );
      expect(extracted.errors).toBeUndefined();
      expect(extracted.data.extractGithubExperience).toMatchObject({
        isDuplicateRepo: false,
        existingExperienceId: null,
        remainingAiQuota: 29,
        sourceMetadata: {
          githubAuthor: 'octocat',
          isVerifiedOwner: false,
          analyzedPrCount: 1,
          analyzedIssueCount: 0,
        },
      });

      const extractionToken = extracted.data.extractGithubExperience
        .extractionToken as string;
      const draft = extracted.data.extractGithubExperience.draft as {
        title: string;
        situation: string;
        task: string;
        action: string;
        result: string;
      };

      const saved = await gql(
        `mutation ($input: CreateExperienceInput!, $extractionToken: String) {
          createExperience(input: $input, extractionToken: $extractionToken) {
            id sourceType sourceUrl
            sourceMetadata { githubAuthor analyzedPrCount }
          }
        }`,
        {
          extractionToken,
          input: {
            ...createInput(),
            title: draft.title,
            situation: draft.situation,
            task: draft.task,
            action: draft.action,
            result: draft.result,
            sourceUrl: 'https://github.com/other/repo',
          },
        },
      );
      expect(saved.errors).toBeUndefined();
      expect(saved.data.createExperience).toMatchObject({
        sourceType: 'GITHUB',
        sourceUrl: 'https://github.com/zest-demo/workspace-web',
        sourceMetadata: { githubAuthor: 'octocat', analyzedPrCount: 1 },
      });

      const duplicate = await gql(
        `mutation ($input: ExtractGithubExperienceInput!) {
          extractGithubExperience(input: $input) {
            isDuplicateRepo
            existingExperienceId
            extractionToken
          }
        }`,
        {
          input: {
            repoUrl: 'https://github.com/zest-demo/workspace-web',
          },
        },
      );
      expect(duplicate.errors).toBeUndefined();
      expect(duplicate.data.extractGithubExperience).toMatchObject({
        isDuplicateRepo: true,
        existingExperienceId: saved.data.createExperience.id,
      });

      const missing = await gql(
        `mutation ($input: ExtractGithubExperienceInput!) {
          extractGithubExperience(input: $input) { extractionToken }
        }`,
        {
          input: { repoUrl: 'https://github.com/zest-demo/missing' },
        },
      );
      expect(errorCode(missing)).toBe('GITHUB_ACCESS_DENIED');

      const forged = await gql(
        `mutation ($input: CreateExperienceInput!, $extractionToken: String) {
          createExperience(input: $input, extractionToken: $extractionToken) { id }
        }`,
        { input: createInput(), extractionToken: 'forged-github-token' },
      );
      expect(errorCode(forged)).toBe('VALIDATION_ERROR');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([
    ['미동의', { aiConsentAt: null, aiConsentVersion: null }],
    ['구버전 동의', { aiConsentAt: new Date(), aiConsentVersion: 'old' }],
  ])('%s면 EXP AI 호출을 모두 막는다', async (_, consent) => {
    await db
      .update(users)
      .set({ ...consent, githubUsername: 'octocat' })
      .where(eq(users.id, ownerId));
    const fetchMock = vi.fn(async () => new Response('{}', { status: 500 }));
    vi.stubGlobal('fetch', fetchMock);

    try {
      const { title, situation, task, action, result } = createInput();
      const responses = [
        await gql(
          `mutation ($input: StarInterviewChatInput!) {
            chatStarInterview(input: $input) { isComplete }
          }`,
          { input: { messages: [] } },
        ),
        await gql(
          `mutation ($input: StarInterviewChatInput!) {
            chatStarInterview(input: $input) { isComplete }
          }`,
          {
            input: {
              messages: [
                { role: 'ASSISTANT', content: '어떤 경험인가요?' },
                { role: 'USER', content: '답변' },
              ],
            },
          },
        ),
        await gql(
          `mutation ($input: ExtractGithubExperienceInput!) {
            extractGithubExperience(input: $input) { extractionToken }
          }`,
          {
            input: { repoUrl: 'https://github.com/zest-demo/workspace-web' },
          },
        ),
        await gql(
          `mutation ($input: SuggestExperienceTagsInput!) {
            suggestExperienceTags(input: $input) { remainingAiQuota }
          }`,
          { input: { title, situation, task, action, result } },
        ),
      ];
      expect(responses.map(errorCode)).toEqual(
        responses.map(() => 'AI_CONSENT_REQUIRED'),
      );
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }

    const [user] = await db.select().from(users).where(eq(users.id, ownerId));
    expect(user?.dailyAiQuotaUsed).toBe(0);
  });

  it('인터뷰와 GitHub 추출은 쿼터를 실제로 차감하고 한도 초과를 반환한다', async () => {
    await db
      .update(users)
      .set({ githubUsername: 'octocat' })
      .where(eq(users.id, ownerId));

    const interview = await gql(
      `mutation ($input: StarInterviewChatInput!) {
        chatStarInterview(input: $input) { remainingAiQuota }
      }`,
      {
        input: {
          messages: [
            { role: 'ASSISTANT', content: '어떤 경험인가요?' },
            { role: 'USER', content: '답변' },
          ],
        },
      },
    );
    expect(interview.errors).toBeUndefined();
    expect(interview.data.chatStarInterview.remainingAiQuota).toBe(29);

    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.includes('/repos/zest-demo/workspace-web/readme')) {
        return new Response('# Demo', { status: 200 });
      }
      if (url.includes('/repos/zest-demo/workspace-web')) {
        return new Response(
          JSON.stringify({
            private: false,
            description: 'demo',
            language: 'TypeScript',
            topics: [],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (url.includes('/search/issues') && url.includes('type%3Apr')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                number: 24,
                title: '오류 처리',
                body: '통합',
                pull_request: {},
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (url.includes('/search/issues')) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response('{}', { status: 500 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { StarInterviewResultSchema, GithubStarResultSchema } =
      await import('@zest/shared');
    const interviewParse = vi.spyOn(StarInterviewResultSchema, 'parse');
    const githubParse = vi.spyOn(GithubStarResultSchema, 'parse');

    try {
      const extracted = await gql(
        `mutation ($input: ExtractGithubExperienceInput!) {
          extractGithubExperience(input: $input) { remainingAiQuota }
        }`,
        {
          input: { repoUrl: 'https://github.com/zest-demo/workspace-web' },
        },
      );
      expect(extracted.errors).toBeUndefined();
      expect(extracted.data.extractGithubExperience.remainingAiQuota).toBe(28);

      await db
        .update(users)
        .set({ dailyAiQuotaLimit: 1, dailyAiQuotaUsed: 0 })
        .where(eq(users.id, ownerId));

      const lastInterview = await gql(
        `mutation ($input: StarInterviewChatInput!) {
          chatStarInterview(input: $input) { remainingAiQuota }
        }`,
        {
          input: {
            messages: [
              { role: 'ASSISTANT', content: '어떤 경험인가요?' },
              { role: 'USER', content: '마지막 답변' },
            ],
          },
        },
      );
      expect(lastInterview.errors).toBeUndefined();
      expect(lastInterview.data.chatStarInterview.remainingAiQuota).toBe(0);

      const openingAfterLimit = await gql(
        `mutation ($input: StarInterviewChatInput!) {
          chatStarInterview(input: $input) { remainingAiQuota }
        }`,
        { input: { messages: [] } },
      );
      expect(openingAfterLimit.errors).toBeUndefined();
      expect(openingAfterLimit.data.chatStarInterview.remainingAiQuota).toBe(0);
      interviewParse.mockClear();
      githubParse.mockClear();

      const exceededInterview = await gql(
        `mutation ($input: StarInterviewChatInput!) {
          chatStarInterview(input: $input) { remainingAiQuota }
        }`,
        {
          input: {
            messages: [
              { role: 'ASSISTANT', content: '어떤 경험인가요?' },
              { role: 'USER', content: '한도 이후 답변' },
            ],
          },
        },
      );
      expect(exceededInterview.errors[0].extensions).toMatchObject({
        code: 'AI_QUOTA_EXCEEDED',
        quotaLimit: 1,
        quotaUsed: 1,
        quotaResetAt: expect.any(String),
      });

      const exceededGithub = await gql(
        `mutation ($input: ExtractGithubExperienceInput!) {
          extractGithubExperience(input: $input) { remainingAiQuota }
        }`,
        {
          input: { repoUrl: 'https://github.com/zest-demo/workspace-web' },
        },
      );
      expect(exceededGithub.errors[0].extensions).toMatchObject({
        code: 'AI_QUOTA_EXCEEDED',
        quotaLimit: 1,
        quotaUsed: 1,
        quotaResetAt: expect.any(String),
      });
      expect(interviewParse).not.toHaveBeenCalled();
      expect(githubParse).not.toHaveBeenCalled();
    } finally {
      interviewParse.mockRestore();
      githubParse.mockRestore();
      vi.unstubAllGlobals();
    }

    const [user] = await db.select().from(users).where(eq(users.id, ownerId));
    expect(user?.dailyAiQuotaUsed).toBe(1);
  });
});
