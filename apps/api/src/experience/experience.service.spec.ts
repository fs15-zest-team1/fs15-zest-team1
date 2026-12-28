import { vi } from 'vitest';
import { AppError } from '../common/app-error.js';
import { ExperienceService } from './experience.service.js';
import type { ExperienceRepository } from './experience.repository.js';
import type { AiService } from '../common/ai/ai.service.js';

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
}) {
  const repo = {
    findOwnedUndeletedById: async () => undefined,
    existsUndeletedById: async () => false,
    findOwnedUndeleted: async () => [],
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
  return new ExperienceService(repo, ai);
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
});
