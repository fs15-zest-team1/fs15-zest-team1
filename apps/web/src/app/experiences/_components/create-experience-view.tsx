'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, FileText, Folder, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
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
import { EMPTY_DRAFT } from '../_lib/mock-data';
import { parseMethod } from '../_lib/preview';
import { useExperienceStore } from '../_lib/store';
import type {
  CreateMethod,
  ExperienceDraft,
  ExperienceFormErrors,
  ExperienceSourceType,
} from '../_lib/types';
import { useTagRecommend } from '../_lib/use-tag-recommend';
import {
  hasFormErrors,
  pickFormErrors,
  validateExperienceDraft,
} from '../_lib/validation';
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
  const leave = useLeave();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const method = parseMethod(searchParams.get('method'));
  const reviewing = searchParams.get('review') === '1';
  const connectCoverLetterId = searchParams.get('connectCoverLetterId');
  const returnTo = searchParams.get('returnTo');
  const previewError = searchParams.get('error') === '1';
  const tagRecommendFail = searchParams.get('tagRecommend') === 'fail';
  const session = searchParams.get('session');
  const { draft, draftSession, setDraft, clearDraftIfSame } =
    useExperienceStore();
  const [form, setForm] = useState<ExperienceDraft>(() => {
    if (previewError) {
      return {
        ...EMPTY_DRAFT,
        periodStart: '2026-12-01',
        periodEnd: '2026-11-30',
        roleTitle: '프론트엔드 개발',
        toolsAndSkillsText: 'React, TypeScript',
      };
    }
    if (
      reviewing &&
      draft?.sourceType === METHOD_SOURCE[method] &&
      (method !== 'github' || (Boolean(session) && draftSession === session))
    ) {
      return draft;
    }
    if (reviewing && method === 'interview') {
      return { ...EMPTY_DRAFT, sourceType: 'INTERVIEW_CHAT' };
    }
    if (reviewing && method === 'github') {
      return { ...EMPTY_DRAFT, sourceType: 'GITHUB' };
    }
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
  const [saved, setSaved] = useState(false);
  const saveActiveRef = useRef(true);
  const createMutation = useMutation({
    mutationFn: (next: ExperienceDraft) =>
      graphqlClient.request(CreateExperienceMutation, {
        input: {
          ...draftToWriteInput(next),
          ...(connectCoverLetterId ? { connectCoverLetterId } : {}),
        },
        extractionToken: next.extractionToken,
      }),
  });
  const formLocked = createMutation.isPending || saved;
  useEffect(() => {
    saveActiveRef.current = true;
    return () => {
      saveActiveRef.current = false;
    };
  }, []);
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
  const missingInterviewDraft =
    reviewing &&
    method === 'interview' &&
    form.sourceType === 'INTERVIEW_CHAT' &&
    !form.extractionToken;
  const missingGithubDraft =
    reviewing &&
    method === 'github' &&
    form.sourceType === 'GITHUB' &&
    !form.extractionToken;
  const persistToApi =
    form.sourceType === 'MANUAL' ||
    ((form.sourceType === 'INTERVIEW_CHAT' || form.sourceType === 'GITHUB') &&
      Boolean(form.extractionToken));
  const dirty = useMemo(
    () =>
      !saved &&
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
    [form, saved],
  );

  function updateForm(patch: Partial<ExperienceDraft>) {
    if (formLocked) return;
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
    if (formLocked) return;
    const nextErrors = validateExperienceDraft(form);
    setErrors(nextErrors);
    if (hasFormErrors(nextErrors)) return;
    setSaveError(null);

    if (!persistToApi) {
      setSaveError(
        form.sourceType === 'GITHUB'
          ? 'GitHub 추출 초안이 만료되었거나 없습니다. 다시 추출해 주세요. 작성한 내용은 그대로 두었어요.'
          : '인터뷰 초안이 만료되었거나 없습니다. 인터뷰를 다시 진행해 주세요. 작성한 내용은 그대로 두었어요.',
      );
      return;
    }

    const savingForm = form;
    try {
      await createMutation.mutateAsync(savingForm);
      await queryClient.invalidateQueries({ queryKey: queryKeys.experiences });
      setSaved(true);
      clearDraftIfSame(savingForm);
      if (!saveActiveRef.current) return;
      if (isInternalPath(returnTo)) {
        leave(returnTo);
        return;
      }
      leave('/experiences');
    } catch (error) {
      setErrors(pickFormErrors(fieldErrors(error)));
      setSaveError(failureMessage(error));
    }
  }

  function convertToManual() {
    setDraft({
      ...form,
      sourceType: 'MANUAL',
      extractionToken: null,
    });
    leave(
      buildNewExperienceHref(searchParams, {
        method: 'manual',
        review: '1',
      }),
    );
  }

  if (showInterview) return <InterviewPanel />;
  if (showGithub) return <GithubPanel />;
  if (missingGithubDraft) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="경험 등록·검수"
          description="GitHub 추출 초안이 없거나 만료되었어요. 다시 추출하거나 직접 작성으로 이어서 저장할 수 있어요."
          descriptionSize="small"
        />
        <InlineFeedback
          variant="warning"
          title="GitHub 추출 초안을 불러오지 못했어요"
          description="페이지를 새로고침하면 검수 중인 초안이 사라질 수 있어요. 작성 중이던 내용이 있으면 직접 작성으로 옮겨 저장하세요."
        />
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() =>
              leave(
                buildNewExperienceHref(searchParams, {
                  method: 'github',
                  review: null,
                }),
              )
            }
          >
            다시 추출하기
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setDraft({
                ...form,
                sourceType: 'MANUAL',
                extractionToken: null,
              });
              leave(
                buildNewExperienceHref(searchParams, {
                  method: 'manual',
                  review: '1',
                }),
              );
            }}
          >
            직접 작성으로 전환
          </Button>
        </div>
      </div>
    );
  }
  if (missingInterviewDraft) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="경험 등록·검수"
          description="인터뷰 초안이 없거나 만료되었어요. 인터뷰를 다시 진행하거나 직접 작성으로 이어서 저장할 수 있어요."
          descriptionSize="small"
        />
        <InlineFeedback
          variant="warning"
          title="인터뷰 초안을 불러오지 못했어요"
          description="페이지를 새로고침하면 검수 중인 초안이 사라질 수 있어요. 작성 중이던 내용이 있으면 직접 작성으로 옮겨 저장하세요."
        />
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() =>
              leave(
                buildNewExperienceHref(searchParams, {
                  method: 'interview',
                  review: null,
                }),
              )
            }
          >
            인터뷰 다시 하기
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setDraft({
                ...form,
                sourceType: 'MANUAL',
                extractionToken: null,
              });
              leave(
                buildNewExperienceHref(searchParams, {
                  method: 'manual',
                  review: '1',
                }),
              );
            }}
          >
            직접 작성으로 전환
          </Button>
        </div>
      </div>
    );
  }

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
              disabled={hasFormErrors(errors) || saved}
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
        {saveError && (
          <InlineFeedback
            title={saveError}
            actions={
              form.sourceType === 'INTERVIEW_CHAT' ||
              form.sourceType === 'GITHUB' ? (
                <button
                  type="button"
                  className="text-label text-brand-subtle-foreground"
                  disabled={formLocked}
                  onClick={convertToManual}
                >
                  직접 작성으로 전환 →
                </button>
              ) : undefined
            }
          />
        )}
        <div className="h-px bg-line" />
        <div className="flex flex-col gap-6 lg:flex-row">
          <ExperienceForm
            draft={form}
            errors={errors}
            disabled={formLocked}
            onChange={updateForm}
          />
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
                  ? form.sourceUrl || '공개 저장소'
                  : form.sourceType === 'INTERVIEW_CHAT'
                    ? '대화로 정리한 STAR 초안'
                    : '직접 입력한 STAR 경험'}
              </p>
              {githubReview && (
                <>
                  <p className="text-body-small text-content-secondary">
                    확인한 개인 PR {form.analyzedPrCount ?? 0}건 · 이슈{' '}
                    {form.analyzedIssueCount ?? 0}건을 바탕으로 만들었어요. 팀
                    작업과 구분해 필요한 내용을 수정하세요.
                  </p>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-label"
                    disabled={formLocked}
                    onClick={() => {
                      const nextSession = session ?? crypto.randomUUID();
                      setDraft(form, nextSession);
                      leave(
                        buildNewExperienceHref(searchParams, {
                          session: nextSession,
                          method: 'github',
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
              disabled={formLocked}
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
