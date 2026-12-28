'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { AlertDialog, AlertDialogAction } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import {
  DeleteExperienceMutation,
  UpdateExperienceMutation,
} from '@/features/experience/mutations';
import { ExperienceQuery } from '@/features/experience/queries';
import {
  errorCode,
  failureMessage,
  fieldErrors,
} from '@/features/experience/graphql-error';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { SOURCE_LABEL } from '../_lib/format';
import {
  draftToWriteInput,
  experienceToDraft,
  readExperience,
} from '../_lib/map';
import type {
  Experience,
  ExperienceDraft,
  ExperienceFormErrors,
} from '../_lib/types';
import { useTagRecommend } from '../_lib/use-tag-recommend';
import {
  hasFormErrors,
  pickFormErrors,
  validateExperienceDraft,
} from '../_lib/validation';
import { ExperienceForm } from './experience-form';
import { TagPanel } from './tag-panel';
import { UnsavedGuard, useLeave } from './unsaved-guard';

function toEditDraft(
  experience: Experience,
  previewOngoing: boolean,
  previewError: boolean,
): ExperienceDraft {
  const draft = experienceToDraft(experience);
  if (previewOngoing) {
    return { ...draft, isOngoing: true, periodEnd: null };
  }
  if (previewError) {
    return {
      ...draft,
      title: '',
      situation: '',
      task: '',
      action: '',
      result: '',
      periodStart: '2026-12-01',
      periodEnd: '2026-11-30',
    };
  }
  return draft;
}

function draftsEqual(left: ExperienceDraft, right: ExperienceDraft) {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function EditExperienceView() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const leave = useLeave();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const previewError = searchParams.get('error') === '1';
  const previewOngoing = searchParams.get('ongoing') === '1';
  const tagRecommendFail = searchParams.get('tagRecommend') === 'fail';
  const experienceQuery = useQuery({
    queryKey: queryKeys.experience(params.id),
    queryFn: ({ signal }) =>
      graphqlClient.request({
        document: ExperienceQuery,
        variables: { id: params.id },
        signal,
      }),
  });
  const experience = experienceQuery.data
    ? readExperience(experienceQuery.data.experience)
    : null;
  const [form, setForm] = useState<ExperienceDraft | null>(null);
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
  const [deleting, setDeleting] = useState(false);
  const [baseline, setBaseline] = useState<ExperienceDraft | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [serverUpdateNotice, setServerUpdateNotice] = useState(false);

  if (experience) {
    const next = toEditDraft(experience, previewOngoing, previewError);
    if (loadedId !== experience.id) {
      setLoadedId(experience.id);
      setForm(next);
      setBaseline(next);
      setServerUpdateNotice(false);
    } else if (
      form &&
      baseline &&
      !previewError &&
      !previewOngoing &&
      !draftsEqual(next, baseline)
    ) {
      if (draftsEqual(form, baseline)) {
        setForm(next);
        setBaseline(next);
        setServerUpdateNotice(false);
      } else if (!serverUpdateNotice) {
        setServerUpdateNotice(true);
      }
    } else if (serverUpdateNotice) {
      setServerUpdateNotice(false);
    }
  }

  const updateMutation = useMutation({
    mutationFn: (next: ExperienceDraft) =>
      graphqlClient.request(UpdateExperienceMutation, {
        id: params.id,
        input: draftToWriteInput(next),
      }),
  });
  const deleteMutation = useMutation({
    mutationFn: () =>
      graphqlClient.request(DeleteExperienceMutation, { id: params.id }),
  });
  const { recommendFailed, recommending, recommend } = useTagRecommend({
    form,
    forceFail: tagRecommendFail,
    onInvalid: setErrors,
    onSuggested: (suggestedIds) => {
      setForm((current) =>
        current
          ? {
              ...current,
              tagIds: Array.from(new Set([...current.tagIds, ...suggestedIds])),
              aiSuggestedTagIds: Array.from(
                new Set([...current.aiSuggestedTagIds, ...suggestedIds]),
              ),
            }
          : current,
      );
    },
  });

  const dirty = useMemo(() => {
    if (!form || !baseline) return false;
    return JSON.stringify(form) !== JSON.stringify(baseline);
  }, [baseline, form]);

  if (deleting) return null;

  const code = errorCode(experienceQuery.error);
  if ((code === 'NOT_FOUND' || code === 'FORBIDDEN') && !form) {
    return (
      <EmptyState
        title="경험을 찾을 수 없어요"
        description="목록에서 다시 선택해 주세요."
        actions={
          <Button onClick={() => router.push('/experiences')}>
            목록으로 돌아가기
          </Button>
        }
      />
    );
  }

  if (experienceQuery.isPending && !form) {
    return (
      <p role="status" className="text-body-small text-content-secondary">
        경험을 불러오는 중
      </p>
    );
  }

  if (!form) {
    return (
      <ErrorState
        title="경험을 불러오지 못했어요"
        description="잠시 후 다시 시도해 주세요."
        actions={
          <Button
            variant="secondary"
            loading={experienceQuery.isFetching}
            onClick={() => void experienceQuery.refetch()}
          >
            다시 시도
          </Button>
        }
      />
    );
  }

  const linked = (experience?.citedCoverLetterCount ?? 0) > 0;
  const experienceId = experience?.id ?? params.id;

  async function handleSave() {
    if (!form) return;
    const nextErrors = validateExperienceDraft(form);
    setErrors(nextErrors);
    if (hasFormErrors(nextErrors)) return;
    setSaveError(null);
    try {
      await updateMutation.mutateAsync(form);
      await queryClient.invalidateQueries({ queryKey: queryKeys.experiences });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.experience(experienceId),
      });
      setBaseline(form);
      leave('/experiences');
    } catch (error) {
      setErrors(pickFormErrors(fieldErrors(error)));
      setSaveError(failureMessage(error));
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteMutation.mutateAsync();
      await queryClient.invalidateQueries({ queryKey: queryKeys.experiences });
      leave('/experiences');
    } catch (error) {
      setDeleting(false);
      setSaveError(
        failureMessage(error, '삭제하지 못했어요. 잠시 후 다시 시도해 주세요.'),
      );
    }
  }

  return (
    <UnsavedGuard dirty={dirty}>
      <div className="space-y-4">
        <PageHeader
          title="경험 상세·편집"
          description="내 경험 · 저장된 STAR 경험"
          descriptionSize="small"
          actions={
            <Button
              onClick={() => void handleSave()}
              disabled={hasFormErrors(errors)}
              loading={updateMutation.isPending}
            >
              저장
            </Button>
          }
        />
        {saveError && <InlineFeedback title={saveError} />}
        {experienceQuery.isError && (
          <InlineFeedback
            title="최신 내용을 다시 불러오지 못했어요"
            description="작성 중인 내용은 그대로 두었어요. 잠시 후 다시 시도해 주세요."
            actions={
              <Button
                variant="secondary"
                loading={experienceQuery.isFetching}
                onClick={() => void experienceQuery.refetch()}
              >
                다시 시도
              </Button>
            }
          />
        )}
        {serverUpdateNotice && experience && (
          <InlineFeedback
            title="저장된 내용이 바뀌었어요"
            description="작성 중인 내용은 그대로 두었어요. 최신 내용을 불러오면 지금 수정한 내용은 사라져요."
            actions={
              <Button
                variant="secondary"
                onClick={() => {
                  const next = toEditDraft(
                    experience,
                    previewOngoing,
                    previewError,
                  );
                  setForm(next);
                  setBaseline(next);
                  setServerUpdateNotice(false);
                }}
              >
                최신 내용 불러오기
              </Button>
            }
          />
        )}
        <div className="h-px bg-line" />
        <div className="flex flex-col gap-6 lg:flex-row">
          <ExperienceForm
            draft={form}
            errors={errors}
            onChange={(patch) => {
              if (!form) return;
              const next = { ...form, ...patch };
              setForm(next);
              if (hasFormErrors(errors)) {
                setErrors(validateExperienceDraft(next));
              }
            }}
          />
          <aside className="flex w-full max-w-[408px] flex-col gap-3">
            <section className="space-y-2 rounded-card bg-surface-page p-3.5">
              <h2 className="text-heading-3">경험 출처</h2>
              <p className="text-label">
                {SOURCE_LABEL[experience?.sourceType ?? form.sourceType]}
              </p>
              <Link
                href="/experiences"
                className="inline-flex items-center gap-1.5 text-label"
              >
                목록으로 돌아가기
                <ChevronRight aria-hidden="true" className="size-4" />
              </Link>
            </section>
            <TagPanel
              tagIds={form.tagIds}
              recommendFailed={recommendFailed}
              recommending={recommending}
              onChange={(tagIds) => {
                if (!form) return;
                const next = {
                  ...form,
                  tagIds,
                  aiSuggestedTagIds: form.aiSuggestedTagIds.filter((id) =>
                    tagIds.includes(id),
                  ),
                };
                setForm(next);
                if (hasFormErrors(errors)) {
                  setErrors(validateExperienceDraft(next));
                }
              }}
              onRecommend={() => void recommend()}
            />
            <div className="h-px bg-line" />
            <h2 className="text-heading-3">연결된 자료</h2>
            <p className="text-body-small text-content-secondary">
              {linked
                ? `자기소개서 ${experience?.citedCoverLetterCount ?? 0}건에 연결돼 있어요.`
                : '연결된 자료가 없어요.'}
            </p>
            <AlertDialog
              trigger={
                <button
                  type="button"
                  className="w-fit text-label text-brand-subtle-foreground"
                >
                  경험 삭제
                </button>
              }
              title="이 경험을 삭제할까요?"
              description={experience?.title ?? form.title}
              actions={
                <AlertDialogAction asChild>
                  <Button
                    variant="secondary"
                    onClick={() => void handleDelete()}
                  >
                    삭제
                  </Button>
                </AlertDialogAction>
              }
            >
              <p className="text-body-small text-content-secondary">
                {linked
                  ? '현재 활성 지원 건의 자기소개서에 연결된 경험이에요. 기존 문항에서는 [삭제된 경험]으로 읽기 전용 보존되며, 새 경험 선택에서는 사용할 수 없어요.'
                  : '내 경험 목록에서 삭제돼요. 삭제하면 새 자기소개서 경험으로 선택할 수 없어요.'}
              </p>
            </AlertDialog>
          </aside>
        </div>
      </div>
    </UnsavedGuard>
  );
}
