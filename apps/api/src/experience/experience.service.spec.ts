import { AI_CONSENT_VERSION } from '@zest/shared';
import { vi } from 'vitest';
import { AppError } from '@/common/app-error.js';
import { ExperienceService } from './experience.service.js';
import type { ExperienceRepository } from './experience.repository.js';
import type { AiService } from '@/common/ai/ai.service.js';
import type { ExtractionTokenService } from './extraction-token.service.js';
import type { UserRepository } from '@/user/user.repository.js';
import type { GithubClient } from './github.client.js';

const star = {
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
  sourceUrl: null,
  tags: [],
};

function createService(overrides?: {
  repo?: Partial<ExperienceRepository>;
  ai?: Partial<AiService>;
  extractionTokens?: Partial<ExtractionTokenService>;
  users?: Partial<UserRepository>;
  github?: Partial<GithubClient>;
}) {
  const repo = {
    findOwnedUndeletedById: async () => undefined,
    existsUndeletedById: async () => false,
    findOwnedUndeleted: async () => [],
    findOwnedUndeletedBySourceUrl: async () => undefined,
    insertExperience: async (
      _tx: unknown,
      values: Record<string, unknown>,
    ) => ({
      id: 'exp-1',
      ...values,
    }),
    updateExperience: async (
      _tx: unknown,
      _userId: unknown,
      _id: unknown,
      values: Record<string, unknown>,
    ) => ({
      id: 'exp-1',
      ...values,
    }),
    replaceTags: async () => undefined,
    syncTagMappings: async () => undefined,
    findTagsByIds: async () => [],
    findTagMappings: async () => [],
    listActiveTags: async () => [],
    transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({}),
    ...overrides?.repo,
  } as unknown as ExperienceRepository;
  const ai = {
    generate: async () => ({ data: { tagIds: [] }, remainingAiQuota: 30 }),
    ...overrides?.ai,
  } as unknown as AiService;
  const extractionTokens = {
    signInterviewChat: () => 'interview-token',
    signGithub: () => 'github-token',
    verify: () => {
      throw new AppError('VALIDATION_ERROR', '추출 토큰이 올바르지 않습니다.');
    },
    assertSourceType: () => undefined,
    ...overrides?.extractionTokens,
  } as unknown as ExtractionTokenService;
  const users = {
    findActiveById: async () => ({
      id: 'user-1',
      githubUsername: 'google-user',
      aiConsentAt: new Date(),
      aiConsentVersion: AI_CONSENT_VERSION,
      dailyAiQuotaLimit: 30,
      dailyAiQuotaUsed: 0,
      quotaResetDate: new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Seoul',
      }).format(new Date()),
    }),
    findOAuthAccount: async () => ({
      provider: 'GOOGLE',
      providerUsername: null,
    }),
    ...overrides?.users,
  } as unknown as UserRepository;
  const github = {
    collectPublicContribution: async () => ({
      owner: 'zest-demo',
      repo: 'workspace-web',
      sourceUrl: 'https://github.com/zest-demo/workspace-web',
      description: 'demo',
      language: 'TypeScript',
      topics: [],
      readme: 'readme',
      pullRequests: [
        { number: 1, title: 'Fix', body: 'body', author: 'google-user' },
      ],
      issues: [],
    }),
    ...overrides?.github,
  } as unknown as GithubClient;
  return new ExperienceService(repo, ai, extractionTokens, users, github);
}

describe('ExperienceService', () => {
  it('진행 중이면 종료일을 비워야 한다', async () => {
    const service = createService();
    await expect(
      service.createExperience('user-1', {
        ...star,
        isOngoing: true,
        periodEnd: '2026-11-30',
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'VALIDATION_ERROR' },
    });
  });

  it('추출 토큰이 있으면 저장을 거절한다', async () => {
    const service = createService();
    await expect(
      service.createExperience('user-1', star, 'forged-token'),
    ).rejects.toBeInstanceOf(AppError);
  });

  it('connectCoverLetterId가 있으면 저장을 거절한다', async () => {
    const service = createService();
    await expect(
      service.createExperience('user-1', {
        ...star,
        connectCoverLetterId: '11111111-1111-4111-8111-111111111111',
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'VALIDATION_ERROR' },
    });
  });

  it('유효한 GitHub 토큰이면 토큰의 sourceUrl만 저장한다', async () => {
    const insertExperience = vi.fn(async (_tx: unknown, values: object) => ({
      id: 'exp-1',
      ...values,
    }));
    const service = createService({
      repo: {
        insertExperience:
          insertExperience as unknown as ExperienceRepository['insertExperience'],
      },
      extractionTokens: {
        verify: () => ({
          sub: 'user-1',
          sourceType: 'GITHUB',
          sourceUrl: 'https://github.com/zest-demo/workspace-web',
          sourceMetadata: {
            githubAuthor: 'google-user',
            isVerifiedOwner: false,
            analyzedPrCount: 1,
            analyzedIssueCount: 0,
          },
        }),
      },
    });

    await service.createExperience(
      'user-1',
      { ...star, sourceUrl: 'https://github.com/other/repo' },
      'github-token',
    );
    expect(insertExperience).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        sourceType: 'GITHUB',
        sourceUrl: 'https://github.com/zest-demo/workspace-web',
      }),
    );
  });

  it('유효한 인터뷰 토큰이면 INTERVIEW_CHAT으로 저장한다', async () => {
    const insertExperience = vi.fn(async (_tx: unknown, values: object) => ({
      id: 'exp-1',
      ...values,
    }));
    const service = createService({
      repo: {
        insertExperience:
          insertExperience as unknown as ExperienceRepository['insertExperience'],
      },
      extractionTokens: {
        verify: () => ({
          sub: 'user-1',
          sourceType: 'INTERVIEW_CHAT',
          sourceUrl: null,
          sourceMetadata: null,
        }),
        assertSourceType: () => undefined,
      },
    });

    await service.createExperience('user-1', star, 'interview-token');
    expect(insertExperience).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ sourceType: 'INTERVIEW_CHAT' }),
    );
  });

  it('GitHub 로그인 ID는 입력값보다 우선하고 검증된 소유자로 표시한다', async () => {
    const collectPublicContribution = vi.fn(async () => ({
      owner: 'zest-demo',
      repo: 'workspace-web',
      sourceUrl: 'https://github.com/zest-demo/workspace-web',
      description: null,
      language: null,
      topics: [],
      readme: null,
      pullRequests: [{ number: 3, title: 'PR', body: null, author: 'octocat' }],
      issues: [],
    }));
    const generate = vi.fn(async ({ mock }: { mock: unknown }) => ({
      data: mock,
      remainingAiQuota: 29,
    }));
    const service = createService({
      users: {
        findOAuthAccount: async () => ({
          provider: 'GITHUB',
          providerUsername: 'octocat',
          createdAt: new Date(),
        }),
      },
      github: {
        collectPublicContribution:
          collectPublicContribution as unknown as GithubClient['collectPublicContribution'],
      },
      ai: { generate: generate as unknown as AiService['generate'] },
    });

    await expect(
      service.extractGithubExperience('user-1', {
        repoUrl: 'https://github.com/zest-demo/workspace-web.git',
        githubUsername: 'ignored-id',
      }),
    ).resolves.toMatchObject({
      extractionToken: 'github-token',
      isDuplicateRepo: false,
      sourceMetadata: {
        githubAuthor: 'octocat',
        isVerifiedOwner: true,
        analyzedPrCount: 1,
        analyzedIssueCount: 0,
      },
    });
    expect(collectPublicContribution).toHaveBeenCalledWith(
      expect.objectContaining({ username: 'octocat' }),
    );
  });

  it('Google 로그인은 입력 GitHub ID가 없으면 프로필 값을 쓴다', async () => {
    const collectPublicContribution = vi.fn(async () => ({
      owner: 'zest-demo',
      repo: 'workspace-web',
      sourceUrl: 'https://github.com/zest-demo/workspace-web',
      description: null,
      language: null,
      topics: [],
      readme: null,
      pullRequests: [],
      issues: [
        { number: 8, title: 'Issue', body: null, author: 'google-user' },
      ],
    }));
    const service = createService({
      github: {
        collectPublicContribution:
          collectPublicContribution as unknown as GithubClient['collectPublicContribution'],
      },
      ai: {
        generate: (async ({ mock }: { mock: unknown }) => ({
          data: mock,
          remainingAiQuota: 30,
        })) as AiService['generate'],
      },
    });

    await service.extractGithubExperience('user-1', {
      repoUrl: 'https://github.com/zest-demo/workspace-web',
    });
    expect(collectPublicContribution).toHaveBeenCalledWith(
      expect.objectContaining({ username: 'google-user' }),
    );
  });

  it('Google 로그인에 GitHub ID가 없으면 추출을 거절한다', async () => {
    const service = createService({
      users: {
        findActiveById: async () =>
          ({
            id: 'user-1',
            githubUsername: null,
          }) as Awaited<ReturnType<UserRepository['findActiveById']>>,
      },
    });
    await expect(
      service.extractGithubExperience('user-1', {
        repoUrl: 'https://github.com/zest-demo/workspace-web',
      }),
    ).rejects.toMatchObject({
      extensions: {
        code: 'VALIDATION_ERROR',
        fieldErrors: { githubUsername: 'GitHub ID를 입력해 주세요.' },
      },
    });
  });

  it('형식이 잘못된 GitHub ID는 형식 오류로 거절한다', async () => {
    const service = createService();
    await expect(
      service.extractGithubExperience('user-1', {
        repoUrl: 'https://github.com/zest-demo/workspace-web',
        githubUsername: '@octocat',
      }),
    ).rejects.toMatchObject({
      extensions: {
        code: 'VALIDATION_ERROR',
        fieldErrors: {
          githubUsername: 'GitHub 사용자 ID 형식을 확인해 주세요.',
        },
      },
    });
  });

  it('같은 저장소의 활성 경험이 있으면 중복 정보를 반환한다', async () => {
    const service = createService({
      repo: {
        findOwnedUndeletedBySourceUrl: async () =>
          ({
            id: '11111111-1111-4111-8111-111111111111',
          }) as Awaited<
            ReturnType<ExperienceRepository['findOwnedUndeletedBySourceUrl']>
          >,
      },
      ai: {
        generate: (async ({ mock }: { mock: unknown }) => ({
          data: mock,
          remainingAiQuota: 30,
        })) as AiService['generate'],
      },
    });

    await expect(
      service.extractGithubExperience('user-1', {
        repoUrl: 'https://github.com/zest-demo/workspace-web',
        githubUsername: 'google-user',
      }),
    ).resolves.toMatchObject({
      isDuplicateRepo: true,
      existingExperienceId: '11111111-1111-4111-8111-111111111111',
      extractionToken: 'github-token',
    });
  });

  it('공개 저장소가 아니거나 활동이 없으면 추출을 거절한다', async () => {
    const denied = createService({
      github: {
        collectPublicContribution: async () => {
          throw new AppError(
            'GITHUB_ACCESS_DENIED',
            '공개 저장소를 찾을 수 없습니다. URL과 공개 여부를 확인해 주세요.',
          );
        },
      },
    });
    await expect(
      denied.extractGithubExperience('user-1', {
        repoUrl: 'https://github.com/zest-demo/missing',
        githubUsername: 'google-user',
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'GITHUB_ACCESS_DENIED' },
    });

    const empty = createService({
      github: {
        collectPublicContribution: async () => ({
          owner: 'zest-demo',
          repo: 'workspace-web',
          sourceUrl: 'https://github.com/zest-demo/workspace-web',
          description: null,
          language: null,
          topics: [],
          readme: null,
          pullRequests: [],
          issues: [],
        }),
      },
    });
    await expect(
      empty.extractGithubExperience('user-1', {
        repoUrl: 'https://github.com/zest-demo/workspace-web',
        githubUsername: 'google-user',
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'GITHUB_ACCESS_DENIED' },
    });
  });

  it('다른 호스트 URL은 GitHub 추출을 거절한다', async () => {
    const service = createService();
    await expect(
      service.extractGithubExperience('user-1', {
        repoUrl: 'https://gitlab.com/zest-demo/workspace-web',
        githubUsername: 'google-user',
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'GITHUB_ACCESS_DENIED' },
    });
  });

  it('인터뷰 대화가 없으면 첫 질문만 반환한다', async () => {
    const generate = vi.fn();
    const service = createService({ ai: { generate } });
    await expect(
      service.chatStarInterview('user-1', {
        messages: [],
        forceGenerateDraft: false,
      }),
    ).resolves.toMatchObject({
      isComplete: false,
      extractionToken: null,
      remainingAiQuota: 30,
    });
    expect(generate).not.toHaveBeenCalled();
  });

  it('인터뷰 오프닝은 오늘 남은 쿼터를 반환한다', async () => {
    const generate = vi.fn();
    const todayKst = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul',
    }).format(new Date());
    const service = createService({
      ai: { generate },
      users: {
        findActiveById: (async () => ({
          id: 'user-1',
          githubUsername: 'google-user',
          aiConsentAt: new Date(),
          aiConsentVersion: AI_CONSENT_VERSION,
          dailyAiQuotaLimit: 30,
          dailyAiQuotaUsed: 5,
          quotaResetDate: todayKst,
        })) as unknown as UserRepository['findActiveById'],
      },
    });
    await expect(
      service.chatStarInterview('user-1', {
        messages: [],
        forceGenerateDraft: false,
      }),
    ).resolves.toMatchObject({ remainingAiQuota: 25 });
    expect(generate).not.toHaveBeenCalled();
  });

  it('인터뷰 오프닝은 날짜가 바뀌면 쿼터를 초기화한 값으로 반환한다', async () => {
    const generate = vi.fn();
    const service = createService({
      ai: { generate },
      users: {
        findActiveById: (async () => ({
          id: 'user-1',
          githubUsername: 'google-user',
          aiConsentAt: new Date(),
          aiConsentVersion: AI_CONSENT_VERSION,
          dailyAiQuotaLimit: 30,
          dailyAiQuotaUsed: 30,
          quotaResetDate: '2020-01-01',
        })) as unknown as UserRepository['findActiveById'],
      },
    });
    await expect(
      service.chatStarInterview('user-1', {
        messages: [],
        forceGenerateDraft: false,
      }),
    ).resolves.toMatchObject({ remainingAiQuota: 30 });
    expect(generate).not.toHaveBeenCalled();
  });

  it('미동의면 인터뷰 오프닝도 막는다', async () => {
    const generate = vi.fn();
    const service = createService({
      ai: { generate },
      users: {
        findActiveById: (async () => ({
          id: 'user-1',
          githubUsername: 'google-user',
          aiConsentAt: null,
          aiConsentVersion: null,
        })) as unknown as UserRepository['findActiveById'],
      },
    });
    await expect(
      service.chatStarInterview('user-1', {
        messages: [],
        forceGenerateDraft: false,
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'AI_CONSENT_REQUIRED' },
    });
    expect(generate).not.toHaveBeenCalled();
  });

  it('답변이 두 개여도 상한 전이면 후속 질문을 반환한다', async () => {
    const generate = vi.fn(async ({ mock }: { mock: unknown }) => ({
      data: mock,
      remainingAiQuota: 30,
    }));
    const service = createService({
      repo: { listActiveTags: async () => [] },
      ai: { generate: generate as unknown as AiService['generate'] },
    });

    await expect(
      service.chatStarInterview('user-1', {
        messages: [
          { role: 'ASSISTANT', content: '첫 질문' },
          { role: 'USER', content: '첫 답변' },
          { role: 'ASSISTANT', content: '후속 질문' },
          { role: 'USER', content: '둘째 답변' },
        ],
        forceGenerateDraft: false,
      }),
    ).resolves.toMatchObject({
      isComplete: false,
      extractionToken: null,
    });
    expect(generate).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: [
          expect.objectContaining({ role: 'user' }),
          expect.objectContaining({ role: 'assistant' }),
          expect.objectContaining({ role: 'user' }),
        ],
      }),
    );
  });

  it('후속 질문이 상한보다 하나 적으면 계속 질문한다', async () => {
    const generate = vi.fn(async ({ mock }: { mock: unknown }) => ({
      data: mock,
      remainingAiQuota: 30,
    }));
    const service = createService({
      repo: { listActiveTags: async () => [] },
      ai: { generate: generate as unknown as AiService['generate'] },
    });
    const messages = Array.from({ length: 6 }, (_, index) => [
      { role: 'ASSISTANT' as const, content: `질문 ${index + 1}` },
      { role: 'USER' as const, content: `답변 ${index + 1}` },
    ]).flat();

    await expect(
      service.chatStarInterview('user-1', {
        messages,
        forceGenerateDraft: false,
      }),
    ).resolves.toMatchObject({
      isComplete: false,
      extractionToken: null,
    });
    const request = generate.mock.calls[0]?.[0] as unknown as {
      system: string;
    };
    expect(request.system).not.toContain('추가 질문을 하지 말고');
  });

  it('후속 질문 상한에 도달하면 AI가 미완료여도 초안과 토큰을 반환한다', async () => {
    const generate = vi.fn(
      async ({
        mock,
        system,
      }: {
        mock: { draft: unknown };
        system: string;
      }) => ({
        data: {
          isComplete: false,
          nextQuestion: '더 알려 주세요.',
          missingElements: ['RESULT'],
          draft: mock.draft,
          suggestedTagIds: [],
        },
        remainingAiQuota: 30,
        system,
      }),
    );
    const service = createService({
      repo: {
        listActiveTags: async () => [
          {
            id: '22222222-2222-4222-8222-222222222222',
            name: 'API 연동',
            axis: 'DOMAIN_DESIGN',
            targetCategory: null,
            description: 'API를 연결한다',
            isActive: true,
            displayOrder: 1,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      },
      ai: { generate: generate as unknown as AiService['generate'] },
    });
    const messages = Array.from({ length: 7 }, (_, index) => [
      { role: 'ASSISTANT' as const, content: `질문 ${index + 1}` },
      { role: 'USER' as const, content: `답변 ${index + 1}` },
    ]).flat();

    await expect(
      service.chatStarInterview('user-1', {
        messages,
        forceGenerateDraft: false,
      }),
    ).resolves.toMatchObject({
      isComplete: true,
      extractionToken: 'interview-token',
    });
    const request = generate.mock.calls[0]?.[0] as unknown as {
      system: string;
      messages: { role: string }[];
    };
    expect(request.system).toContain('추가 질문을 하지 말고');
    expect(request.system).toContain(
      '답변에서 확인되지 않았어요. 직접 입력해 주세요.',
    );
    expect(request.system).toContain('missingElements');
    expect(request.system).toContain('22222222-2222-4222-8222-222222222222');
    expect(request.messages[0]?.role).toBe('user');
  });

  it('질문 상한 응답은 안내 문구와 missingElements를 그대로 반환한다', async () => {
    const placeholder = '답변에서 확인되지 않았어요. 직접 입력해 주세요.';
    const generate = vi.fn(async () => ({
      data: {
        isComplete: true,
        nextQuestion: null,
        missingElements: ['TASK', 'ACTION', 'RESULT'],
        draft: {
          title: '공통 폼 접근성 개선',
          roleTitle: null,
          toolsAndSkills: [],
          situation: '공통 폼 검토 기준이 없어 누락이 반복됐어요.',
          task: placeholder,
          action: placeholder,
          result: placeholder,
        },
        suggestedTagIds: [],
      },
      remainingAiQuota: 30,
    }));
    const service = createService({
      ai: { generate: generate as unknown as AiService['generate'] },
    });
    const messages = Array.from({ length: 7 }, (_, index) => [
      { role: 'ASSISTANT' as const, content: `질문 ${index + 1}` },
      { role: 'USER' as const, content: `답변 ${index + 1}` },
    ]).flat();

    await expect(
      service.chatStarInterview('user-1', {
        messages,
        forceGenerateDraft: false,
      }),
    ).resolves.toMatchObject({
      isComplete: true,
      nextQuestion: null,
      missingElements: ['TASK', 'ACTION', 'RESULT'],
      draft: {
        situation: '공통 폼 검토 기준이 없어 누락이 반복됐어요.',
        task: placeholder,
        action: placeholder,
        result: placeholder,
      },
      extractionToken: 'interview-token',
    });
  });

  it('대화 순서와 길이가 올바르지 않으면 인터뷰를 거절한다', async () => {
    const service = createService();
    await expect(
      service.chatStarInterview('user-1', {
        messages: [{ role: 'USER', content: '답만 있음' }],
        forceGenerateDraft: false,
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'VALIDATION_ERROR' },
    });
    await expect(
      service.chatStarInterview('user-1', {
        messages: [
          { role: 'ASSISTANT', content: '질문' },
          { role: 'USER', content: '   ' },
        ],
        forceGenerateDraft: false,
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'VALIDATION_ERROR' },
    });
    await expect(
      service.chatStarInterview('user-1', {
        messages: [{ role: 'ASSISTANT', content: '질문만 있음' }],
        forceGenerateDraft: false,
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'VALIDATION_ERROR' },
    });
    await expect(
      service.chatStarInterview('user-1', {
        messages: Array.from({ length: 8 }, (_, index) => [
          { role: 'ASSISTANT' as const, content: `질문 ${index + 1}` },
          { role: 'USER' as const, content: `답변 ${index + 1}` },
        ]).flat(),
        forceGenerateDraft: false,
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'VALIDATION_ERROR' },
    });
  });

  it('비활성 태그의 신규 연결을 막는다', async () => {
    const service = createService({
      repo: {
        findTagsByIds: async () => [
          {
            id: '11111111-1111-4111-8111-111111111111',
            name: '비활성',
            axis: 'COLLAB_COMM',
            targetCategory: null,
            description: null,
            isActive: false,
            displayOrder: 0,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      },
    });
    await expect(
      service.createExperience('user-1', {
        ...star,
        tags: [
          {
            tagId: '11111111-1111-4111-8111-111111111111',
            isAiSuggested: false,
          },
        ],
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'VALIDATION_ERROR' },
    });
  });

  it('추천 결과는 활성 태그만 남긴다', async () => {
    const active = {
      id: '22222222-2222-4222-8222-222222222222',
      name: 'API 연동',
      axis: 'DOMAIN_DESIGN' as const,
      targetCategory: null,
      description: null,
      isActive: true,
      displayOrder: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const service = createService({
      repo: {
        listActiveTags: async () => [active],
      },
      ai: {
        generate: (async () => ({
          data: {
            tagIds: [active.id, '33333333-3333-4333-8333-333333333333'],
          },
          remainingAiQuota: 29,
        })) as AiService['generate'],
      },
    });

    await expect(
      service.suggestExperienceTags('user-1', star),
    ).resolves.toEqual({
      suggestedTags: [active],
      remainingAiQuota: 29,
    });
  });

  it('달력에 없는 날짜는 저장을 거절한다', async () => {
    const service = createService();
    await expect(
      service.createExperience('user-1', {
        ...star,
        periodStart: '2026-02-31',
      }),
    ).rejects.toMatchObject({
      extensions: {
        code: 'VALIDATION_ERROR',
        fieldErrors: { periodStart: '날짜는 YYYY-MM-DD 형식이어야 합니다.' },
      },
    });
  });

  it('연도 0000 날짜는 저장을 거절한다', async () => {
    const service = createService();
    await expect(
      service.createExperience('user-1', {
        ...star,
        periodStart: '0000-01-01',
      }),
    ).rejects.toMatchObject({
      extensions: {
        code: 'VALIDATION_ERROR',
        fieldErrors: { periodStart: '날짜는 YYYY-MM-DD 형식이어야 합니다.' },
      },
    });
  });

  it('제목이 150자를 넘으면 길이 제한 메시지를 반환한다', async () => {
    const service = createService();
    await expect(
      service.createExperience('user-1', {
        ...star,
        title: '가'.repeat(151),
      }),
    ).rejects.toMatchObject({
      extensions: {
        code: 'VALIDATION_ERROR',
        fieldErrors: { title: '경험 제목은 150자 이하여야 합니다.' },
      },
    });
  });

  it('태그가 그대로면 매핑을 다시 쓰지 않고 동기화만 요청한다', async () => {
    const tagId = '22222222-2222-4222-8222-222222222222';
    const current = {
      id: '11111111-1111-4111-8111-111111111111',
      userId: 'user-1',
      ...star,
      sourceType: 'MANUAL' as const,
      sourceMetadata: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };
    const mapping = {
      experienceId: current.id,
      isAiSuggested: false,
      createdAt: new Date('2026-12-01T00:00:00.000Z'),
      tag: {
        id: tagId,
        name: 'API 연동',
        axis: 'DOMAIN_DESIGN' as const,
        targetCategory: null,
        description: null,
        isActive: true,
        displayOrder: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    };
    const replaceTags = vi.fn();
    const syncTagMappings = vi.fn();
    const service = createService({
      repo: {
        findOwnedUndeletedById: async () => current,
        findTagMappings: async () => [mapping],
        findTagsByIds: async () => [mapping.tag],
        replaceTags,
        syncTagMappings,
      },
    });

    await service.updateExperience('user-1', current.id, {
      title: '제목만 수정',
      tags: [{ tagId, isAiSuggested: false }],
    });

    expect(replaceTags).not.toHaveBeenCalled();
    expect(syncTagMappings).toHaveBeenCalledWith(
      {},
      current.id,
      [mapping],
      [{ tagId, isAiSuggested: false }],
    );
  });

  describe('getOwnedExperiencesWithTags', () => {
    const experience = (id: string) => ({
      id,
      userId: 'user-1',
      title: `경험 ${id}`,
      roleTitle: null,
      periodStart: null,
      periodEnd: null,
      isOngoing: false,
      toolsAndSkills: [],
      situation: '상황',
      task: '과제',
      action: '행동',
      result: '결과',
      sourceType: 'MANUAL' as const,
      sourceUrl: null,
      sourceMetadata: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    });
    const mapping = (
      experienceId: string,
      tagId: string,
      isActive: boolean,
    ) => ({
      experienceId,
      isAiSuggested: false,
      createdAt: new Date(),
      tag: {
        id: tagId,
        name: `태그 ${tagId}`,
        axis: 'EXECUTION_QUALITY' as const,
        targetCategory: null,
        description: null,
        displayOrder: 1,
        isActive,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    it('본인 경험마다 연결된 태그를 붙이고 태그 없는 경험은 빈 배열로 둔다', async () => {
      const tagged = mapping('exp-1', 'tag-1', false);
      const findTagMappingsByExperienceIds = vi.fn(async () => [tagged]);
      const service = createService({
        repo: {
          findOwnedUndeleted: async () => [
            experience('exp-1'),
            experience('exp-2'),
          ],
          findTagMappingsByExperienceIds,
        },
      });

      const result = await service.getOwnedExperiencesWithTags('user-1');

      expect(result.map((item) => [item.id, item.tags])).toEqual([
        ['exp-1', [tagged]],
        ['exp-2', []],
      ]);
      expect(findTagMappingsByExperienceIds).toHaveBeenCalledWith(
        ['exp-1', 'exp-2'],
        undefined,
      );
    });

    it('경험이 없으면 태그를 조회하지 않고 빈 배열을 반환한다', async () => {
      const findTagMappingsByExperienceIds = vi.fn(async () => []);
      const service = createService({
        repo: {
          findOwnedUndeleted: async () => [],
          findTagMappingsByExperienceIds,
        },
      });

      await expect(
        service.getOwnedExperiencesWithTags('user-1'),
      ).resolves.toEqual([]);
      expect(findTagMappingsByExperienceIds).not.toHaveBeenCalled();
    });

    it('전달한 트랜잭션으로 경험과 태그를 조회한다', async () => {
      const tx = { id: 'tx-1' } as never;
      const findOwnedUndeleted = vi.fn(async () => [experience('exp-1')]);
      const findTagMappingsByExperienceIds = vi.fn(async () => []);
      const service = createService({
        repo: { findOwnedUndeleted, findTagMappingsByExperienceIds },
      });

      await service.getOwnedExperiencesWithTags('user-1', tx);

      expect(findOwnedUndeleted).toHaveBeenCalledWith('user-1', {}, tx);
      expect(findTagMappingsByExperienceIds).toHaveBeenCalledWith(
        ['exp-1'],
        tx,
      );
    });
  });

  it('GITHUB 경험의 sourceUrl 변경은 거절한다', async () => {
    const current = {
      id: '22222222-2222-4222-8222-222222222222',
      userId: 'user-1',
      title: 'GitHub 경험',
      roleTitle: null,
      periodStart: null,
      periodEnd: null,
      isOngoing: false,
      toolsAndSkills: [],
      situation: '상황',
      task: '과제',
      action: '행동',
      result: '결과',
      sourceType: 'GITHUB' as const,
      sourceUrl: 'https://github.com/zest-demo/workspace-web',
      sourceMetadata: {
        githubAuthor: 'octocat',
        isVerifiedOwner: false,
        analyzedPrCount: 1,
        analyzedIssueCount: 0,
      },
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };
    const service = createService({
      repo: {
        findOwnedUndeletedById: async () => current,
      },
    });

    await expect(
      service.updateExperience('user-1', current.id, {
        sourceUrl: 'https://github.com/facebook/react',
      }),
    ).rejects.toMatchObject({
      extensions: {
        code: 'VALIDATION_ERROR',
        fieldErrors: {
          sourceUrl: '추출된 경험의 출처 URL은 변경할 수 없습니다.',
        },
      },
    });
  });
});
