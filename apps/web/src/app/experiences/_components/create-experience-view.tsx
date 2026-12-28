'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, FileText, Folder, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { CreateExperienceMutation } from '@/features/experience/mutations';
import {
  failureMessage,
  fieldErrors,
} from '@/features/experience/graphql-error';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { buildNewExperienceHref, isInternalPath } from '../_lib/format';
import { draftToWriteInput } from '../_lib/map';
import {
  EMPTY_DRAFT,
  GITHUB_REVIEW_DRAFT,
  INTERVIEW_REVIEW_DRAFT,
} from '../_lib/mock-data';
import { parseMethod } from '../_lib/preview';
import { useExperienceStore } from '../_lib/store';
import type {
  CreateMethod,
  ExperienceDraft,
  ExperienceFormErrors,
  ExperienceSourceType,
} from '../_lib/types';
import { useTagRecommend } from '../_lib/use-tag-recommend';
import { hasFormErrors, validateExperienceDraft } from '../_lib/validation';
import { ExperienceForm } from './experience-form';
import { GithubPanel } from './github-panel';
import { InterviewPanel } from './interview-panel';
import { TagPanel } from './tag-panel';
import { UnsavedGuard, useLeave } from './unsaved-guard';

const METHOD_SOURCE: Record<CreateMethod, ExperienceSourceType> = {
  manual: 'MANUAL',
  interview: 'INTERVIEW_CHAT',
  github: 'GITHUB',
};

const METHODS: {
  id: CreateMethod;
  title: string;
  description: string;
  icon: typeof FileText;
}[] = [
  {
    id: 'manual',
    title: '직접 작성',
    description: '경험을 STAR로 작성',
    icon: FileText,
  },
  {
    id: 'interview',
    title: 'AI STAR 인터뷰',
    description: '대화로 부족한 내용 보완',
    icon: MessageCircle,
  },
  {
    id: 'github',
    title: 'GitHub 추출',
    description: '공개 저장소의 개인 활동 활용',
    icon: Folder,
  },
];

export function CreateExperienceView() {
  const router = useRouter();
  const leave = useLeave();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const method = parseMethod(searchParams.get('method'));
  const reviewing = searchParams.get('review') === '1';
  const connectCoverLetterId = searchParams.get('connectCoverLetterId');
  const returnTo = searchParams.get('returnTo');
  const previewError = searchParams.get('error') === '1';
  const tagRecommendFail = searchParams.get('tagRecommend') === 'fail';
  const { draft, setDraft, saveExperience } = useExperienceStore();
  const [form, setForm] = useState<ExperienceDraft>(() => {
    if (previewError) {
      return {
        ...EMPTY_DRAFT,
        periodStart: '2026-12-01',
        periodEnd: '2026-11-30',
        roleTitle: '프론트엔드 개발',
        toolsAndSkillsText: 'React, TypeScript',
        sourceType: 'GITHUB',
        sourceUrl: GITHUB_REVIEW_DRAFT.sourceUrl,
      };
    }
    if (reviewing && draft?.sourceType === METHOD_SOURCE[method]) return draft;
    if (reviewing && method === 'github') {
      return {
        ...GITHUB_REVIEW_DRAFT,
        githubDuplicate: searchParams.get('github') === 'duplicate',
      };
    }
    if (reviewing && method === 'interview') return INTERVIEW_REVIEW_DRAFT;
    return { ...EMPTY_DRAFT };
  });
  const [errors, setErrors] = useState<ExperienceFormErrors>(
    previewError
      ? {
          title: '경험 제목을 입력해 주세요.',
          periodEnd: '종료일은 시작일 이후여야 해요.',
          situation: '필수 내용을 입력해 주세요.',
          task: '필수 내용을 입력해 주세요.',
          action: '필수 내용을 입력해 주세요.',
          result: '필수 내용을 입력해 주세요.',
        }
      : {},
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const createMutation = useMutation({
    mutationFn: (next: ExperienceDraft) =>
      graphqlClient.request(CreateExperienceMutation, {
        input: draftToWriteInput(next),
      }),
  });
  const { recommendFailed, recommending, recommend } = useTagRecommend({
    form,
    forceFail: tagRecommendFail,
    onInvalid: setErrors,
    onSuggested: (suggestedIds) => {
      setForm((current) => ({
        ...current,
        tagIds: Array.from(new Set([...current.tagIds, ...suggestedIds])),
        aiSuggestedTagIds: Array.from(
          new Set([...current.aiSuggestedTagIds, ...suggestedIds]),
        ),
      }));
    },
  });

  const showInterview = method === 'interview' && !reviewing;
  const showGithub = method === 'github' && !reviewing;
  const persistToApi = form.sourceType === 'MANUAL';
  const dirty = useMemo(
    () =>
      Boolean(
        form.title ||
        form.situation ||
        form.task ||
        form.action ||
        form.result ||
        form.roleTitle ||
        form.periodStart ||
        form.periodEnd ||
        form.isOngoing ||
        form.toolsAndSkillsText ||
        form.tagIds.length,
      ),
    [form],
  );

  function updateForm(patch: Partial<ExperienceDraft>) {
    const next = { ...form, ...patch };
    setForm(next);
    if (hasFormErrors(errors)) {
      setErrors(validateExperienceDraft(next));
    }
  }

  function methodHref(next: CreateMethod) {
    return buildNewExperienceHref(searchParams, {
      method: next,
      review: null,
    });
  }

  async function handleSave() {
    const nextErrors = validateExperienceDraft(form);
    setErrors(nextErrors);
    if (hasFormErrors(nextErrors)) return;
    setSaveError(null);

    if (!persistToApi) {
      saveExperience(form);
      setDraft(null);
      if (isInternalPath(returnTo)) {
        leave(returnTo);
        return;
      }
      leave('/experiences');
      return;
    }

    try {
      await createMutation.mutateAsync(form);
      await queryClient.invalidateQueries({ queryKey: queryKeys.experiences });
      setDraft(null);
      if (isInternalPath(returnTo)) {
        leave(returnTo);
        return;
      }
      leave('/experiences');
    } catch (error) {
      const details = fieldErrors(error);
      setErrors({
        title: details.title,
        periodEnd: details.periodEnd,
        situation: details.situation,
        task: details.task,
        action: details.action,
        result: details.result,
      });
      setSaveError(failureMessage(error));
    }
  }

  if (showInterview) return <InterviewPanel />;
  if (showGithub) return <GithubPanel />;

  const githubReview = form.sourceType === 'GITHUB';

  return (
    <UnsavedGuard dirty={dirty}>
      <div className="space-y-4">
        <PageHeader
          title="경험 등록·검수"
          description={
            connectCoverLetterId
              ? '저장하면 내 경험에 추가되고, 작성 중이던 문항으로 돌아갑니다. 자기소개서 문항 연결은 이후 연동에서 처리합니다.'
              : '추출한 STAR 초안을 확인하고 내 경험에 저장하세요.'
          }
          descriptionSize="small"
          actions={
            <Button
              onClick={() => void handleSave()}
              disabled={hasFormErrors(errors)}
              loading={createMutation.isPending}
            >
              저장
            </Button>
          }
        />
        <div className="grid gap-2 md:grid-cols-3">
          {METHODS.map((item) => {
            const selected = githubReview
              ? item.id === 'github'
              : form.sourceType === 'INTERVIEW_CHAT'
                ? item.id === 'interview'
                : item.id === method ||
                  (method === 'manual' && item.id === 'manual');
            return (
              <Link
                key={item.id}
                href={methodHref(item.id)}
                className={`flex h-[63px] items-center gap-2.5 rounded-control px-3 text-left ${
                  selected
                    ? 'bg-brand-subtle'
                    : 'border border-line bg-surface-default'
                }`}
              >
                <item.icon
                  aria-hidden="true"
                  className="size-5 shrink-0 text-content-secondary"
                />
                <span>
                  <span className="block text-emphasis">{item.title}</span>
                  <span className="block text-caption text-content-secondary">
                    {item.description}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
        {form.githubDuplicate && (
          <InlineFeedback title="이미 저장한 경험이 있어요. 추출한 내용을 검수한 뒤 저장할 수 있어요." />
        )}
        {saveError && <InlineFeedback title={saveError} />}
        <div className="h-px bg-line" />
        <div className="flex flex-col gap-6 lg:flex-row">
          <ExperienceForm draft={form} errors={errors} onChange={updateForm} />
          <aside className="flex w-full max-w-[408px] flex-col gap-3">
            <section className="space-y-2 rounded-card bg-surface-page p-3.5">
              <h2 className="text-heading-3">
                {githubReview
                  ? 'GitHub 추출 초안'
                  : form.sourceType === 'INTERVIEW_CHAT'
                    ? 'AI STAR 인터뷰 초안'
                    : '직접 작성'}
              </h2>
              <p className="text-label">
                {githubReview
                  ? '공개 저장소 · seojian-demo'
                  : form.sourceType === 'INTERVIEW_CHAT'
                    ? '대화로 정리한 STAR 초안'
                    : '직접 입력한 STAR 경험'}
              </p>
              {githubReview && (
                <>
                  <p className="text-body-small text-content-secondary">
                    개인 PR·커밋을 확인한 뒤, 팀 작업과 구분해 필요한 내용을
                    수정하세요.
                  </p>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-label"
                    onClick={() => {
                      setDraft(form);
                      router.push(
                        buildNewExperienceHref(searchParams, {
                          method: 'github',
                          github: form.githubDuplicate
                            ? 'duplicate'
                            : 'success',
                          review: null,
                        }),
                      );
                    }}
                  >
                    추출 근거 보기
                    <ChevronRight aria-hidden="true" className="size-4" />
                  </button>
                </>
              )}
            </section>
            <TagPanel
              tagIds={form.tagIds}
              recommendFailed={recommendFailed}
              recommending={recommending}
              onChange={(tagIds) =>
                updateForm({
                  tagIds,
                  aiSuggestedTagIds: form.aiSuggestedTagIds.filter((id) =>
                    tagIds.includes(id),
                  ),
                })
              }
              onRecommend={() => void recommend()}
            />
            <p className="text-body-small text-content-secondary">
              {connectCoverLetterId
                ? '저장 실패 시 작성 내용은 그대로 유지돼요.'
                : '저장하면 내 경험 보관함에 추가돼요.'}
            </p>
          </aside>
        </div>
      </div>
    </UnsavedGuard>
  );
}
