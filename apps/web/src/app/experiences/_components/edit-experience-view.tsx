'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { AlertDialog, AlertDialogAction } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { PROJECT_KIND_LABEL, SOURCE_LABEL } from '../_lib/format';
import { experienceToDraft } from '../_lib/mock-data';
import { useExperienceStore } from '../_lib/store';
import type { ExperienceDraft, ExperienceFormErrors } from '../_lib/types';
import { hasFormErrors, validateExperienceDraft } from '../_lib/validation';
import { ExperienceForm } from './experience-form';
import { TagPanel } from './tag-panel';
import { UnsavedGuard, useLeave } from './unsaved-guard';

export function EditExperienceView() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const leave = useLeave();
  const searchParams = useSearchParams();
  const { getExperience, saveExperience, deleteExperience } =
    useExperienceStore();
  const experience = getExperience(params.id);
  const previewError = searchParams.get('error') === '1';
  const previewOngoing = searchParams.get('ongoing') === '1';
  const tagRecommendFail = searchParams.get('tagRecommend') === 'fail';
  const [form, setForm] = useState<ExperienceDraft | null>(() => {
    if (!experience) return null;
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
  const [recommendFailed, setRecommendFailed] = useState(tagRecommendFail);
  const [deleting, setDeleting] = useState(false);
  const [baseline, setBaseline] = useState(form);

  const dirty = useMemo(() => {
    if (!form || !baseline) return false;
    return JSON.stringify(form) !== JSON.stringify(baseline);
  }, [baseline, form]);

  if (deleting) return null;

  if (!experience || !form) {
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

  const linked = experience.connectedMaterials.length > 0;
  const experienceId = experience.id;

  function handleSave() {
    if (!form) return;
    const nextErrors = validateExperienceDraft(form);
    setErrors(nextErrors);
    if (hasFormErrors(nextErrors)) return;
    saveExperience(form, experienceId);
    setBaseline(form);
    leave('/experiences');
  }

  return (
    <UnsavedGuard dirty={dirty}>
      <div className="space-y-4">
        <PageHeader
          title="경험 상세·편집"
          description="내 경험 · 저장된 STAR 경험"
          descriptionSize="small"
          actions={
            <Button onClick={handleSave} disabled={hasFormErrors(errors)}>
              저장
            </Button>
          }
        />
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
                {PROJECT_KIND_LABEL[experience.projectKind]} ·{' '}
                {SOURCE_LABEL[experience.sourceType]}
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
              onChange={(tagIds) =>
                setForm((current) =>
                  current ? { ...current, tagIds } : current,
                )
              }
              onRecommend={() => {
                if (tagRecommendFail) {
                  setRecommendFailed(true);
                  return;
                }
                setForm((current) =>
                  current
                    ? {
                        ...current,
                        tagIds: Array.from(
                          new Set([...current.tagIds, 'tag-quality']),
                        ),
                      }
                    : current,
                );
              }}
            />
            <div className="h-px bg-line" />
            <h2 className="text-heading-3">연결된 자료</h2>
            <p className="text-body-small text-content-secondary">
              {linked
                ? experience.connectedMaterials.join(', ')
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
              description={experience.title}
              actions={
                <AlertDialogAction asChild>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setDeleting(true);
                      deleteExperience(experienceId);
                      router.push('/experiences');
                    }}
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
