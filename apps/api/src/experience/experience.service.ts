import { Injectable } from '@nestjs/common';
import { TagSuggestionResultSchema, ToolsAndSkillsSchema } from '@zest/shared';
import { z } from 'zod';
import { AiService } from '../common/ai/ai.service.js';
import { AppError, ErrorCode } from '../common/app-error.js';
import { env } from '../env.js';
import type {
  CreateExperienceInput,
  ExperienceFilterInput,
  ExperienceTagInput,
  SuggestExperienceTagsInput,
  UpdateExperienceInput,
} from './experience.model.js';
import {
  ExperienceRepository,
  type ExperienceRow,
  type ExperienceTagMappingRow,
  type ExperienceTransaction,
  type TagRow,
} from './experience.repository.js';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const requiredText = (label: string, max?: number) => {
  let schema = z.string().trim().min(1, `${label}을 입력해 주세요.`);
  if (max) schema = schema.max(max, `${label}은 ${max}자 이하여야 합니다.`);
  return schema;
};

function emptyToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function parseDate(value: string | null | undefined, field: string) {
  if (value == null || value === '') return null;
  if (!DATE_PATTERN.test(value)) {
    throw new AppError(ErrorCode.VALIDATION_ERROR, '입력값을 확인해 주세요.', {
      fieldErrors: { [field]: '날짜는 YYYY-MM-DD 형식이어야 합니다.' },
    });
  }
  return value;
}

function requireUuid(id: string, message: string) {
  if (!z.guid().safeParse(id).success) {
    throw new AppError(ErrorCode.NOT_FOUND, message);
  }
  return id;
}

@Injectable()
export class ExperienceService {
  constructor(
    private readonly repo: ExperienceRepository,
    private readonly ai: AiService,
  ) {}

  private async denyAccess(experienceId: string): Promise<never> {
    if (await this.repo.existsUndeletedById(experienceId)) {
      throw new AppError(ErrorCode.FORBIDDEN, '경험에 접근할 수 없습니다.');
    }
    throw new AppError(ErrorCode.NOT_FOUND, '경험을 찾을 수 없습니다.');
  }

  async getExperience(userId: string, experienceId: string) {
    const experience = await this.repo.findOwnedUndeletedById(
      userId,
      requireUuid(experienceId, '경험을 찾을 수 없습니다.'),
    );
    if (!experience) return this.denyAccess(experienceId);
    return experience;
  }

  getExperiences(userId: string, filter?: ExperienceFilterInput | null) {
    const tagIds = filter?.tagIds?.filter(Boolean) ?? [];
    for (const tagId of tagIds) {
      if (!z.guid().safeParse(tagId).success) {
        throw new AppError(
          ErrorCode.VALIDATION_ERROR,
          '입력값을 확인해 주세요.',
          {
            fieldErrors: { tagIds: '태그 ID가 올바르지 않습니다.' },
          },
        );
      }
    }
    return this.repo.findOwnedUndeleted(userId, {
      query: filter?.query,
      tagIds: tagIds.length ? tagIds : undefined,
      axis: filter?.axis,
      sourceType: filter?.sourceType,
    });
  }

  listTags(filter: {
    onlyActive?: boolean | null;
    axis?: TagRow['axis'] | null;
    targetCategory?: TagRow['targetCategory'];
  }) {
    return this.repo.listTags({
      onlyActive: filter.onlyActive,
      axis: filter.axis ?? undefined,
      targetCategory: filter.targetCategory ?? undefined,
    });
  }

  async createExperience(
    userId: string,
    input: CreateExperienceInput,
    extractionToken?: string | null,
  ) {
    if (extractionToken) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        '추출 토큰이 올바르지 않습니다.',
      );
    }
    const values = this.parseWritableFields(input, true);
    const tags = await this.resolveTagMappings(input.tags ?? [], []);

    return this.repo.transaction(async (tx) => {
      const created = await this.repo.insertExperience(tx, {
        userId,
        ...values,
        sourceType: 'MANUAL',
        sourceMetadata: null,
      });
      await this.repo.replaceTags(tx, created.id, tags);
      return created;
    });
  }

  async updateExperience(
    userId: string,
    experienceId: string,
    input: UpdateExperienceInput,
  ) {
    const current = await this.getExperience(userId, experienceId);
    const next = {
      title: input.title ?? current.title,
      roleTitle:
        input.roleTitle === undefined ? current.roleTitle : input.roleTitle,
      periodStart:
        input.periodStart === undefined
          ? current.periodStart
          : input.periodStart,
      periodEnd:
        input.periodEnd === undefined ? current.periodEnd : input.periodEnd,
      isOngoing: input.isOngoing ?? current.isOngoing,
      toolsAndSkills: input.toolsAndSkills ?? current.toolsAndSkills,
      situation: input.situation ?? current.situation,
      task: input.task ?? current.task,
      action: input.action ?? current.action,
      result: input.result ?? current.result,
      sourceUrl:
        input.sourceUrl === undefined ? current.sourceUrl : input.sourceUrl,
    };
    const values = this.parseWritableFields(next, true);
    const existingMappings =
      input.tags === undefined || input.tags === null
        ? null
        : await this.repo.findTagMappings(current.id);
    const tags =
      existingMappings === null
        ? null
        : await this.resolveTagMappings(input.tags ?? [], existingMappings);

    return this.repo.transaction(async (tx) => {
      const updated = await this.repo.updateExperience(
        tx,
        userId,
        current.id,
        values,
      );
      if (!updated) return this.denyAccess(current.id);
      if (tags) {
        await this.repo.replaceTags(tx, current.id, tags);
        const bumped = await this.repo.updateExperience(
          tx,
          userId,
          current.id,
          {
            updatedAt: new Date(),
          },
        );
        return bumped ?? updated;
      }
      return updated;
    });
  }

  async deleteExperience(userId: string, experienceId: string) {
    const current = await this.getExperience(userId, experienceId);
    return this.repo.transaction(async (tx) => {
      const deleted = await this.repo.softDelete(tx, userId, current.id);
      if (!deleted) return this.denyAccess(current.id);
      return true;
    });
  }

  async suggestExperienceTags(
    userId: string,
    input: SuggestExperienceTagsInput,
  ) {
    this.parseWritableFields(
      {
        title: input.title,
        roleTitle: input.roleTitle,
        isOngoing: false,
        toolsAndSkills: input.toolsAndSkills ?? [],
        situation: input.situation,
        task: input.task,
        action: input.action,
        result: input.result,
      },
      true,
    );
    const activeTags = await this.repo.listActiveTags();
    if (activeTags.length === 0) {
      return { suggestedTags: [], remainingAiQuota: 30 };
    }

    const mockIds = activeTags
      .slice(0, env.TAG_SUGGEST_LIMIT ?? activeTags.length)
      .map((tag) => tag.id);
    const result = await this.ai.generate({
      userId,
      feature: 'TAGGING',
      system: [
        '당신은 IT 취업 준비용 표준 역량 태그 추천기다.',
        '주어진 STAR 경험을 보고 활성 표준 태그 ID만 고른다.',
        '목록에 없는 ID는 반환하지 않는다.',
        env.TAG_SUGGEST_LIMIT
          ? `최대 ${env.TAG_SUGGEST_LIMIT}개까지 추천한다.`
          : '관련 있는 태그만 추천한다.',
        'JSON으로 { "tagIds": string[] } 만 반환한다.',
      ].join(' '),
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            experience: {
              title: input.title,
              roleTitle: input.roleTitle ?? null,
              toolsAndSkills: input.toolsAndSkills ?? [],
              situation: input.situation,
              task: input.task,
              action: input.action,
              result: input.result,
            },
            tags: activeTags.map((tag) => ({
              id: tag.id,
              name: tag.name,
              axis: tag.axis,
              description: tag.description,
            })),
          }),
        },
      ],
      schema: TagSuggestionResultSchema,
      mock: { tagIds: mockIds },
    });

    const allowed = new Map(activeTags.map((tag) => [tag.id, tag]));
    const suggestedTags: TagRow[] = [];
    for (const tagId of result.data.tagIds) {
      const tag = allowed.get(tagId);
      if (!tag || suggestedTags.some((item) => item.id === tag.id)) continue;
      suggestedTags.push(tag);
      if (
        env.TAG_SUGGEST_LIMIT &&
        suggestedTags.length >= env.TAG_SUGGEST_LIMIT
      ) {
        break;
      }
    }
    return {
      suggestedTags,
      remainingAiQuota: result.remainingAiQuota,
    };
  }

  private parseWritableFields(
    input: {
      title: string;
      roleTitle?: string | null;
      periodStart?: string | null;
      periodEnd?: string | null;
      isOngoing: boolean;
      toolsAndSkills: string[];
      situation: string;
      task: string;
      action: string;
      result: string;
      sourceUrl?: string | null;
    },
    requireStar: boolean,
  ) {
    const fieldErrors: Record<string, string> = {};
    const title = requiredText('경험 제목', 150).safeParse(input.title);
    if (!title.success) fieldErrors.title = '경험 제목을 입력해 주세요.';

    const starFields = ['situation', 'task', 'action', 'result'] as const;
    const star: Record<(typeof starFields)[number], string> = {
      situation: '',
      task: '',
      action: '',
      result: '',
    };
    if (requireStar) {
      for (const field of starFields) {
        const parsed = requiredText(field).safeParse(input[field]);
        if (!parsed.success) fieldErrors[field] = '필수 내용을 입력해 주세요.';
        else star[field] = parsed.data;
      }
    }

    const roleTitle = emptyToNull(input.roleTitle);
    if (roleTitle && roleTitle.length > 100) {
      fieldErrors.roleTitle = '맡은 역할은 100자 이하여야 합니다.';
    }
    const sourceUrl = emptyToNull(input.sourceUrl);
    if (sourceUrl && sourceUrl.length > 500) {
      fieldErrors.sourceUrl = '출처 URL은 500자 이하여야 합니다.';
    }

    const periodStart = parseDate(input.periodStart, 'periodStart');
    let periodEnd = parseDate(input.periodEnd, 'periodEnd');
    if (input.isOngoing) {
      if (input.periodEnd) {
        fieldErrors.periodEnd = '진행 중인 경험은 종료일을 비워 주세요.';
      }
      periodEnd = null;
    } else if (periodStart && periodEnd && periodStart > periodEnd) {
      fieldErrors.periodEnd = '종료일은 시작일 이후여야 해요.';
    }

    const skills = ToolsAndSkillsSchema.safeParse(input.toolsAndSkills ?? []);
    if (!skills.success) {
      fieldErrors.toolsAndSkills = '활용 기술 형식을 확인해 주세요.';
    }

    if (Object.keys(fieldErrors).length > 0) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        '입력값을 확인해 주세요.',
        {
          fieldErrors,
        },
      );
    }

    return {
      title: title.data!,
      roleTitle,
      periodStart,
      periodEnd,
      isOngoing: input.isOngoing,
      toolsAndSkills: skills.data!,
      situation: star.situation,
      task: star.task,
      action: star.action,
      result: star.result,
      sourceUrl,
    };
  }

  private async resolveTagMappings(
    requested: ExperienceTagInput[],
    existing: ExperienceTagMappingRow[],
    tx?: ExperienceTransaction,
  ) {
    const unique = new Map<string, boolean>();
    for (const item of requested) {
      if (!z.guid().safeParse(item.tagId).success) {
        throw new AppError(
          ErrorCode.VALIDATION_ERROR,
          '입력값을 확인해 주세요.',
          {
            fieldErrors: { tags: '태그 ID가 올바르지 않습니다.' },
          },
        );
      }
      unique.set(item.tagId, Boolean(item.isAiSuggested));
    }
    const tagIds = [...unique.keys()];
    const found = await this.repo.findTagsByIds(tagIds, tx);
    if (found.length !== tagIds.length) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        '입력값을 확인해 주세요.',
        {
          fieldErrors: { tags: '존재하지 않는 태그가 있습니다.' },
        },
      );
    }
    const existingIds = new Set(existing.map((row) => row.tag.id));
    for (const tag of found) {
      if (!tag.isActive && !existingIds.has(tag.id)) {
        throw new AppError(
          ErrorCode.VALIDATION_ERROR,
          '입력값을 확인해 주세요.',
          { fieldErrors: { tags: '비활성 태그는 새로 연결할 수 없습니다.' } },
        );
      }
    }
    return tagIds.map((tagId) => ({
      tagId,
      isAiSuggested: unique.get(tagId) ?? false,
    }));
  }
}

export type { ExperienceRow };
