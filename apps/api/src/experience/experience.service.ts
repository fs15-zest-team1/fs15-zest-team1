import { Injectable } from '@nestjs/common';
import {
  GithubStarResultSchema,
  StarInterviewResultSchema,
  TagSuggestionResultSchema,
  ToolsAndSkillsSchema,
  type ExperienceSourceMetadata,
  type GithubStarResult,
  type StarInterviewResult,
} from '@zest/shared';
import { z } from 'zod';
import { AiService } from '@/common/ai/ai.service.js';
import { AppError, ErrorCode } from '@/common/app-error.js';
import { env } from '@/env.js';
import { UserRepository, type UserRow } from '@/user/user.repository.js';
import { assertAiConsent } from '@/user/user.service.js';
import type {
  CreateExperienceInput,
  ExperienceFilterInput,
  ExperienceTagInput,
  ExtractGithubExperienceInput,
  StarChatMessageInput,
  StarInterviewChatInput,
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
import { ExtractionTokenService } from './extraction-token.service.js';
import { requireGithubFetchLimits } from './github-fetch-limits.js';
import { GithubClient } from './github.client.js';
import { parseGithubRepoUrl, parseGithubUsername } from './github-url.js';
import { isCalendarDate } from './graphql-date.js';

export const STAR_INTERVIEW_OPENING_QUESTION =
  '어떤 프로젝트에서 어떤 문제를 발견했나요? 경험의 배경을 먼저 알려 주세요.';

const GITHUB_STAR_MOCK_DRAFT = {
  title: '공개 저장소 개인 기여 정리',
  roleTitle: '개발',
  toolsAndSkills: ['GitHub'],
  situation:
    '공개 저장소에서 확인한 개인 PR·이슈를 바탕으로 기여 내용을 정리해야 했어요.',
  task: '팀 전체 성과와 구분되는 본인 작업을 STAR로 정리하는 것이 과제였어요.',
  action:
    '수집된 PR·이슈에서 본인이 수행한 변경과 논의를 골라 개인 기여로 정리했어요.',
  result:
    '검수할 수 있는 STAR 초안이 만들어졌고, 확인되지 않은 내용은 직접 보완하면 돼요.',
};

const STAR_INTERVIEW_MOCK_DRAFT = {
  title: '컴포넌트 검토 기준 정리',
  roleTitle: '프론트엔드 개발',
  toolsAndSkills: ['React', 'TypeScript'],
  situation:
    '팀 프로젝트에서 공통 컴포넌트의 검토 기준을 정리했어요. 리뷰 때 버튼과 입력창의 일부 상태가 누락되는 문제를 발견했습니다.',
  task: '누락을 줄이기 위해 리뷰에서 확인할 버튼·입력창 상태를 팀과 합의해야 했어요.',
  action:
    '리뷰에서 확인할 버튼·입력창 상태를 팀과 합의하고, 체크 기준을 문서로 정리했어요.',
  result: '리뷰에 같은 기준을 적용해 누락된 상태를 확인할 수 있었어요.',
};

const requiredText = (label: string, max?: number) => {
  let schema = z.string().trim().min(1, `${label}을 입력해 주세요.`);
  if (max) schema = schema.max(max, `${label}은 ${max}자 이하여야 합니다.`);
  return schema;
};

function emptyToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function remainingAiQuota(
  user: Pick<
    UserRow,
    'dailyAiQuotaLimit' | 'dailyAiQuotaUsed' | 'quotaResetDate'
  >,
) {
  const todayKst = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
  }).format(new Date());
  const used = user.quotaResetDate >= todayKst ? user.dailyAiQuotaUsed : 0;
  return Math.max(0, user.dailyAiQuotaLimit - used);
}

function parseDate(value: string | null | undefined, field: string) {
  if (value == null || value === '') return null;
  if (!isCalendarDate(value)) {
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
    private readonly extractionTokens: ExtractionTokenService,
    private readonly users: UserRepository,
    private readonly github: GithubClient,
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

  // 다른 도메인이 본인 경험과 연결된 태그(비활성 포함)를 한 번에 읽는 조회 함수다.
  async getOwnedExperiencesWithTags(
    userId: string,
    tx?: ExperienceTransaction,
  ) {
    const experiences = await this.repo.findOwnedUndeleted(userId, {}, tx);
    if (experiences.length === 0) return [];
    const mappings = await this.repo.findTagMappingsByExperienceIds(
      experiences.map((experience) => experience.id),
      tx,
    );
    const tagsByExperienceId = new Map<string, ExperienceTagMappingRow[]>();
    for (const mapping of mappings) {
      const list = tagsByExperienceId.get(mapping.experienceId);
      if (list) list.push(mapping);
      else tagsByExperienceId.set(mapping.experienceId, [mapping]);
    }
    return experiences.map((experience) => ({
      ...experience,
      tags: tagsByExperienceId.get(experience.id) ?? [],
    }));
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
    if (input.connectCoverLetterId) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        '자소서 문항 연결은 아직 지원하지 않습니다.',
      );
    }

    let sourceType: 'MANUAL' | 'INTERVIEW_CHAT' | 'GITHUB' = 'MANUAL';
    let sourceMetadata: ExperienceSourceMetadata | null = null;
    let tokenSourceUrl: string | null = null;
    if (extractionToken) {
      const payload = this.extractionTokens.verify(extractionToken, userId);
      if (payload.sourceType === 'INTERVIEW_CHAT') {
        sourceType = 'INTERVIEW_CHAT';
        sourceMetadata = payload.sourceMetadata;
      } else if (payload.sourceType === 'GITHUB') {
        if (!payload.sourceUrl) {
          throw new AppError(
            ErrorCode.VALIDATION_ERROR,
            '추출 토큰이 올바르지 않습니다.',
          );
        }
        sourceType = 'GITHUB';
        sourceMetadata = payload.sourceMetadata;
        tokenSourceUrl = payload.sourceUrl;
      } else {
        throw new AppError(
          ErrorCode.VALIDATION_ERROR,
          '추출 토큰이 올바르지 않습니다.',
        );
      }
    }

    const values = this.parseWritableFields(input, true);
    const tags = await this.resolveTagMappings(input.tags ?? [], []);
    const sourceUrl =
      sourceType === 'INTERVIEW_CHAT'
        ? null
        : sourceType === 'GITHUB'
          ? tokenSourceUrl
          : values.sourceUrl;

    return this.repo.transaction(async (tx) => {
      const created = await this.repo.insertExperience(tx, {
        userId,
        ...values,
        sourceType,
        sourceUrl,
        sourceMetadata,
      });
      await this.repo.replaceTags(tx, created.id, tags);
      return created;
    });
  }

  async chatStarInterview(userId: string, input: StarInterviewChatInput) {
    const user = await this.users.findActiveById(userId);
    assertAiConsent(user);
    if (!user) {
      throw new AppError(
        ErrorCode.AI_CONSENT_REQUIRED,
        'AI 기능을 사용하려면 이용 동의가 필요합니다.',
      );
    }
    const messages = this.parseStarChatMessages(input.messages ?? []);
    if (messages.length === 0) {
      return {
        isComplete: false,
        nextQuestion: STAR_INTERVIEW_OPENING_QUESTION,
        missingElements: ['SITUATION', 'TASK', 'ACTION', 'RESULT'] as const,
        draft: null,
        suggestedTags: [],
        extractionToken: null,
        remainingAiQuota: remainingAiQuota(user),
      };
    }

    const followUpsAsked = this.countFollowUpQuestions(messages);
    const mustComplete =
      Boolean(input.forceGenerateDraft) ||
      followUpsAsked >= env.STAR_INTERVIEW_MAX_FOLLOW_UPS;
    const activeTags = await this.repo.listActiveTags();
    const mock = this.buildStarInterviewMock(
      messages,
      mustComplete,
      activeTags,
    );
    const tagCatalog = activeTags.map((tag) => ({
      id: tag.id,
      name: tag.name,
      axis: tag.axis,
      description: tag.description,
    }));

    const result = await this.ai.generate({
      userId,
      feature: 'STAR_CHAT',
      system: [
        '당신은 IT 취업 준비용 STAR 경험 인터뷰어다.',
        '사용자 답변만으로 Situation, Task, Action, Result를 채울 수 있으면 초안을 만든다.',
        '사용자 답변에 없는 역할·수치·성과를 만들지 않는다.',
        mustComplete
          ? '이번 응답에서는 추가 질문을 하지 말고, 지금까지의 사용자 답변에 있는 사실만으로 isComplete=true 와 STAR 초안을 반환한다. 답변에서 확인되지 않은 STAR 항목은 빈 문자열을 쓰지 말고 "답변에서 확인되지 않았어요. 직접 입력해 주세요."로 채우고, 그 항목만 missingElements에 넣는다. 답변으로 채운 항목은 missingElements에 넣지 않는다.'
          : 'STAR가 충분하면 isComplete=true, 부족하면 한 번에 후속 질문 하나만 하고 isComplete=false 와 nextQuestion을 반환한다.',
        '추천 태그는 아래 활성 표준 태그 ID만 사용한다.',
        env.TAG_SUGGEST_LIMIT
          ? `추천 태그는 최대 ${env.TAG_SUGGEST_LIMIT}개까지 고른다.`
          : '관련 있는 태그만 추천한다.',
        `활성 표준 태그 목록: ${JSON.stringify(tagCatalog)}`,
        'JSON으로 { isComplete, nextQuestion, missingElements, draft, suggestedTagIds } 만 반환한다.',
      ].join(' '),
      messages: this.toStarInterviewLlmMessages(messages),
      schema: StarInterviewResultSchema,
      mock,
    });

    return this.toStarInterviewPayload(
      userId,
      result.data,
      result.remainingAiQuota,
      mustComplete,
      activeTags,
    );
  }

  async extractGithubExperience(
    userId: string,
    input: ExtractGithubExperienceInput,
  ) {
    const { prLimit, issueLimit } = requireGithubFetchLimits();
    const repo = parseGithubRepoUrl(input.repoUrl);
    if (!repo) {
      throw new AppError(
        ErrorCode.GITHUB_ACCESS_DENIED,
        '공개 GitHub 저장소 URL만 추출할 수 있습니다.',
      );
    }

    const identity = await this.resolveGithubIdentity(
      userId,
      input.githubUsername,
    );
    assertAiConsent(await this.users.findActiveById(userId));
    const contribution = await this.github.collectPublicContribution({
      owner: repo.owner,
      repo: repo.repo,
      username: identity.username,
      prLimit,
      issueLimit,
    });
    if (
      contribution.pullRequests.length === 0 &&
      contribution.issues.length === 0
    ) {
      throw new AppError(
        ErrorCode.GITHUB_ACCESS_DENIED,
        '이 저장소에서 해당 GitHub ID의 PR·이슈 활동을 찾지 못했습니다.',
      );
    }

    const sourceUrl = contribution.sourceUrl || repo.sourceUrl;
    const existing = await this.repo.findOwnedUndeletedBySourceUrl(
      userId,
      sourceUrl,
    );
    const sourceMetadata: ExperienceSourceMetadata = {
      githubAuthor: identity.username,
      isVerifiedOwner: identity.isVerifiedOwner,
      analyzedPrCount: contribution.pullRequests.length,
      analyzedIssueCount: contribution.issues.length,
    };

    const activeTags = await this.repo.listActiveTags();
    const tagCatalog = activeTags.map((tag) => ({
      id: tag.id,
      name: tag.name,
      axis: tag.axis,
      description: tag.description,
    }));
    const mock: GithubStarResult = {
      draft: GITHUB_STAR_MOCK_DRAFT,
      suggestedTagIds: activeTags
        .slice(0, env.TAG_SUGGEST_LIMIT ?? 1)
        .map((tag) => tag.id),
    };

    const result = await this.ai.generate({
      userId,
      feature: 'GITHUB_STAR',
      system: [
        '당신은 IT 취업 준비용 GitHub 경험 추출기다.',
        '공개 저장소의 팀 성과와 대상 GitHub ID의 개인 기여를 구분한다.',
        '제공된 저장소 설명, README, PR, 이슈에 있는 사실만 사용한다.',
        '확인되지 않은 역할·수치·성과를 만들지 않는다.',
        'pullRequests와 issues는 githubUsername이 작성한 활동이다. 이 목록을 개인 기여의 근거로 사용한다.',
        'author가 githubUsername과 같으면 해당 PR·이슈를 개인 작성 활동으로 본다.',
        '개인이 작성하거나 담당한 PR·이슈를 중심으로 STAR 초안을 만든다.',
        '추천 태그는 아래 활성 표준 태그 ID만 사용한다.',
        env.TAG_SUGGEST_LIMIT
          ? `추천 태그는 최대 ${env.TAG_SUGGEST_LIMIT}개까지 고른다.`
          : '관련 있는 태그만 추천한다.',
        `활성 표준 태그 목록: ${JSON.stringify(tagCatalog)}`,
        'JSON으로 { draft, suggestedTagIds } 만 반환한다.',
      ].join(' '),
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            repoUrl: sourceUrl,
            githubUsername: identity.username,
            isVerifiedOwner: identity.isVerifiedOwner,
            repository: {
              description: contribution.description,
              language: contribution.language,
              topics: contribution.topics,
              readme: contribution.readme,
            },
            pullRequests: contribution.pullRequests,
            issues: contribution.issues,
          }),
        },
      ],
      schema: GithubStarResultSchema,
      mock,
    });

    const suggestedTags = this.pickSuggestedTags(
      result.data.suggestedTagIds,
      activeTags,
    );

    return {
      draft: result.data.draft,
      suggestedTags,
      sourceMetadata,
      sourceUrl,
      isDuplicateRepo: Boolean(existing),
      existingExperienceId: existing?.id ?? null,
      extractionToken: this.extractionTokens.signGithub(
        userId,
        sourceUrl,
        sourceMetadata,
      ),
      remainingAiQuota: result.remainingAiQuota,
    };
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
      sourceUrl: this.resolveUpdatedSourceUrl(current, input.sourceUrl),
    };
    const values = this.parseWritableFields(next, true);

    return this.repo.transaction(async (tx) => {
      const updated = await this.repo.updateExperience(
        tx,
        userId,
        current.id,
        values,
      );
      if (!updated) return this.denyAccess(current.id);
      if (input.tags !== undefined && input.tags !== null) {
        const existingMappings = await this.repo.findTagMappings(
          current.id,
          tx,
        );
        const tags = await this.resolveTagMappings(
          input.tags ?? [],
          existingMappings,
          tx,
        );
        await this.repo.syncTagMappings(tx, current.id, existingMappings, tags);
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

  private async resolveGithubIdentity(
    userId: string,
    requestedUsername?: string | null,
  ) {
    const user = await this.users.findActiveById(userId);
    if (!user) {
      throw new AppError(ErrorCode.UNAUTHENTICATED, '로그인이 필요합니다.');
    }
    const oauth = await this.users.findOAuthAccount(userId);
    if (oauth?.provider === 'GITHUB') {
      const username = parseGithubUsername(oauth.providerUsername);
      if (!username) {
        throw new AppError(
          ErrorCode.VALIDATION_ERROR,
          '입력값을 확인해 주세요.',
          {
            fieldErrors: {
              githubUsername: 'GitHub 로그인 계정의 ID를 확인할 수 없습니다.',
            },
          },
        );
      }
      return { username, isVerifiedOwner: true };
    }

    const requested = requestedUsername?.trim() ?? '';
    if (requested) {
      const username = parseGithubUsername(requested);
      if (!username) {
        throw new AppError(
          ErrorCode.VALIDATION_ERROR,
          '입력값을 확인해 주세요.',
          {
            fieldErrors: {
              githubUsername: 'GitHub 사용자 ID 형식을 확인해 주세요.',
            },
          },
        );
      }
      return { username, isVerifiedOwner: false };
    }

    const username = parseGithubUsername(user.githubUsername);
    if (!username) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        '입력값을 확인해 주세요.',
        {
          fieldErrors: {
            githubUsername: 'GitHub ID를 입력해 주세요.',
          },
        },
      );
    }
    return { username, isVerifiedOwner: false };
  }

  private resolveUpdatedSourceUrl(
    current: ExperienceRow,
    requested: string | null | undefined,
  ) {
    if (current.sourceType === 'MANUAL') {
      return requested === undefined ? current.sourceUrl : requested;
    }
    if (requested === undefined) return current.sourceUrl;
    const next = requested?.trim() || null;
    if (next !== (current.sourceUrl ?? null)) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        '입력값을 확인해 주세요.',
        {
          fieldErrors: {
            sourceUrl: '추출된 경험의 출처 URL은 변경할 수 없습니다.',
          },
        },
      );
    }
    return current.sourceUrl;
  }

  private pickSuggestedTags(tagIds: string[], activeTags: TagRow[]) {
    const allowed = new Map(activeTags.map((tag) => [tag.id, tag]));
    const suggestedTags: TagRow[] = [];
    for (const tagId of tagIds) {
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
    return suggestedTags;
  }

  private parseStarChatMessages(messages: StarChatMessageInput[]) {
    const maxMessages = (env.STAR_INTERVIEW_MAX_FOLLOW_UPS + 1) * 2;
    if (messages.length > maxMessages) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        '입력값을 확인해 주세요.',
        {
          fieldErrors: {
            messages: '인터뷰 대화가 허용된 길이를 넘었습니다.',
          },
        },
      );
    }

    const parsed = messages.map((message, index) => {
      const content = message.content.trim();
      if (!content) {
        throw new AppError(
          ErrorCode.VALIDATION_ERROR,
          '입력값을 확인해 주세요.',
          { fieldErrors: { messages: '대화 내용을 입력해 주세요.' } },
        );
      }
      const expected = index % 2 === 0 ? 'ASSISTANT' : 'USER';
      if (message.role !== expected) {
        throw new AppError(
          ErrorCode.VALIDATION_ERROR,
          '입력값을 확인해 주세요.',
          {
            fieldErrors: {
              messages: '인터뷰 대화는 질문과 답변이 번갈아 이어져야 합니다.',
            },
          },
        );
      }
      return { role: message.role, content };
    });

    if (parsed.length > 0 && parsed[parsed.length - 1]?.role !== 'USER') {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        '입력값을 확인해 주세요.',
        {
          fieldErrors: {
            messages: '마지막 메시지는 사용자 답변이어야 합니다.',
          },
        },
      );
    }
    return parsed;
  }

  private countFollowUpQuestions(
    messages: { role: StarChatMessageInput['role'] }[],
  ) {
    const assistantCount = messages.filter(
      (message) => message.role === 'ASSISTANT',
    ).length;
    return Math.max(0, assistantCount - 1);
  }

  private toStarInterviewLlmMessages(
    messages: { role: StarChatMessageInput['role']; content: string }[],
  ) {
    const [opening, firstAnswer, ...rest] = messages;
    return [
      {
        role: 'user' as const,
        content: `인터뷰 질문: ${opening?.content ?? ''}\n사용자 답변: ${firstAnswer?.content ?? ''}`,
      },
      ...rest.map((message) => ({
        role:
          message.role === 'USER' ? ('user' as const) : ('assistant' as const),
        content: message.content,
      })),
    ];
  }

  private buildStarInterviewMock(
    messages: { role: StarChatMessageInput['role']; content: string }[],
    mustComplete: boolean,
    activeTags: TagRow[],
  ): StarInterviewResult {
    const userAnswers = messages
      .filter((message) => message.role === 'USER')
      .map((message) => message.content);
    const complete = mustComplete;
    if (!complete) {
      return {
        isComplete: false,
        nextQuestion: '본인이 직접 한 행동과 그 결과는 무엇이었나요?',
        missingElements: ['ACTION', 'RESULT'],
        draft: null,
        suggestedTagIds: [],
      };
    }
    return {
      isComplete: true,
      nextQuestion: null,
      missingElements: [],
      draft: {
        ...STAR_INTERVIEW_MOCK_DRAFT,
        situation: userAnswers[0] ?? STAR_INTERVIEW_MOCK_DRAFT.situation,
        action:
          userAnswers[1] ?? userAnswers[0] ?? STAR_INTERVIEW_MOCK_DRAFT.action,
      },
      suggestedTagIds: activeTags
        .slice(0, env.TAG_SUGGEST_LIMIT ?? 1)
        .map((tag) => tag.id),
    };
  }

  private toStarInterviewPayload(
    userId: string,
    data: StarInterviewResult,
    remainingAiQuota: number,
    mustComplete: boolean,
    activeTags: TagRow[],
  ) {
    const complete = mustComplete || data.isComplete;
    if (!complete) {
      if (!data.nextQuestion) {
        throw new AppError(
          ErrorCode.AI_UPSTREAM_ERROR,
          'AI 응답을 가져오지 못했습니다. 다시 시도해 주세요.',
        );
      }
      return {
        isComplete: false,
        nextQuestion: data.nextQuestion,
        missingElements: data.missingElements,
        draft: null,
        suggestedTags: [],
        extractionToken: null,
        remainingAiQuota,
      };
    }

    if (!data.draft) {
      throw new AppError(
        ErrorCode.AI_UPSTREAM_ERROR,
        'AI 응답을 가져오지 못했습니다. 다시 시도해 주세요.',
      );
    }

    const allowed = new Map(activeTags.map((tag) => [tag.id, tag]));
    const suggestedTags: TagRow[] = [];
    for (const tagId of data.suggestedTagIds) {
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
      isComplete: true,
      nextQuestion: null,
      missingElements: data.missingElements,
      draft: data.draft,
      suggestedTags,
      extractionToken: this.extractionTokens.signInterviewChat(userId),
      remainingAiQuota,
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
    if (!title.success) {
      fieldErrors.title =
        title.error.issues[0]?.message ?? '경험 제목을 입력해 주세요.';
    }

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
