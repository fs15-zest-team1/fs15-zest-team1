'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import {
  CreateCertificationMutation,
  DeleteCertificationMutation,
  UpdateCertificationMutation,
} from '@/features/certification/mutations';
import { CertificationsQuery } from '@/features/certification/queries';
import { failureMessage } from '@/lib/graphql-error';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import {
  draftToCertificationInput,
  expiryDateLabel,
  expiryRemainingLabel,
  kstTodayLabel,
  readCertification,
  type Certification,
  type CertificationDraft,
} from '../_lib/certification';
import { formatDate } from '../_lib/format';
import { CertificationFormDialog } from './certification-form-dialog';
import { EXPERIENCE_TABS, ExperiencesTabs } from './experiences-tabs';

const destructiveDeleteClasses =
  '[&>span]:bg-status-negative/12! [&>span]:text-status-negative-strong! [&:hover>span]:bg-status-negative/18! [&:active>span]:bg-status-negative/24!';

const specsTableColumns =
  'md:grid-cols-[minmax(11.5625rem,185fr)_minmax(9rem,144fr)_minmax(7.375rem,118fr)_minmax(9.6875rem,155fr)_minmax(11.3125rem,181fr)_minmax(6.875rem,110fr)_minmax(7.5rem,243fr)]';

function CertificationActions({
  certification,
  pending,
  deletePending,
  onSave,
  onDelete,
}: {
  certification: Certification;
  pending: boolean;
  deletePending: boolean;
  onSave: (draft: CertificationDraft) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  return (
    <div className="flex items-center gap-3 md:justify-center">
      <CertificationFormDialog
        trigger={
          <button
            type="button"
            className="text-label text-brand-subtle-foreground hover:underline"
          >
            수정
          </button>
        }
        certification={certification}
        pending={pending}
        onSubmit={onSave}
      />
      <AlertDialog
        open={deleteOpen}
        onOpenChange={(next) => {
          if (deletePending) return;
          setDeleteOpen(next);
          if (next) setDeleteError(null);
        }}
        trigger={
          <button
            type="button"
            className="text-label text-brand-subtle-foreground hover:underline"
          >
            삭제
          </button>
        }
        title="이 스펙을 삭제할까요?"
        description={certification.name}
        actions={
          <AlertDialogAction asChild>
            <Button
              className={destructiveDeleteClasses}
              loading={deletePending}
              onClick={(event) => {
                event.preventDefault();
                setDeleteError(null);
                void onDelete()
                  .then(() => setDeleteOpen(false))
                  .catch((error: unknown) => {
                    setDeleteError(
                      failureMessage(
                        error,
                        '삭제하지 못했어요. 잠시 후 다시 시도해 주세요.',
                      ),
                    );
                  });
              }}
            >
              삭제
            </Button>
          </AlertDialogAction>
        }
      >
        <p className="text-body-small text-content-secondary">
          삭제한 스펙은 복구할 수 없어요.
        </p>
        {deleteError && (
          <p className="text-body-small text-status-negative-strong">
            {deleteError}
          </p>
        )}
      </AlertDialog>
    </div>
  );
}

export function SpecsListView() {
  const queryClient = useQueryClient();
  const listQuery = useQuery({
    queryKey: queryKeys.certifications,
    queryFn: ({ signal }) =>
      graphqlClient.request({
        document: CertificationsQuery,
        signal,
      }),
    refetchOnMount: 'always',
  });

  const certifications =
    listQuery.data?.certifications.map(readCertification) ?? [];
  const hasList = listQuery.data != null;

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: queryKeys.certifications });
  }

  const createMutation = useMutation({
    mutationFn: (draft: CertificationDraft) =>
      graphqlClient.request({
        document: CreateCertificationMutation,
        variables: { input: draftToCertificationInput(draft) },
      }),
    onSuccess: refresh,
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, draft }: { id: string; draft: CertificationDraft }) =>
      graphqlClient.request({
        document: UpdateCertificationMutation,
        variables: { id, input: draftToCertificationInput(draft) },
      }),
    onSettled: refresh,
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      graphqlClient.request({
        document: DeleteCertificationMutation,
        variables: { id },
      }),
    onSettled: refresh,
  });

  async function save(
    draft: CertificationDraft,
    certification?: Certification,
  ) {
    if (certification) {
      await updateMutation.mutateAsync({ id: certification.id, draft });
      return;
    }
    await createMutation.mutateAsync(draft);
  }

  const pending =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending;

  async function remove(id: string) {
    await deleteMutation.mutateAsync(id);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="내 스펙"
        description="등록한 자격증과 어학 성적을 관리하고 만료일을 확인하세요."
        actions={
          <CertificationFormDialog
            trigger={<Button>스펙 등록</Button>}
            pending={createMutation.isPending}
            onSubmit={(draft) => save(draft)}
          />
        }
      />
      <ExperiencesTabs current="specs" />
      <div
        role="tabpanel"
        id={EXPERIENCE_TABS[1].panelId}
        aria-labelledby={EXPERIENCE_TABS[1].tabId}
        className="space-y-4"
      >
        {listQuery.isPending && !hasList && (
          <p role="status" className="text-body-small text-content-secondary">
            스펙 목록을 불러오는 중
          </p>
        )}

        {listQuery.isError && !hasList && (
          <ErrorState
            title="스펙 목록을 불러오지 못했어요"
            description="잠시 후 다시 시도해 주세요."
            actions={
              <Button
                variant="secondary"
                loading={listQuery.isFetching}
                onClick={() => void listQuery.refetch()}
              >
                다시 시도
              </Button>
            }
          />
        )}

        {hasList && (
          <>
            {listQuery.isError && (
              <InlineFeedback
                variant="error"
                title="스펙 목록을 다시 불러오지 못했어요"
                description="잠시 후 다시 시도해 주세요."
                actions={
                  <Button
                    variant="secondary"
                    loading={listQuery.isFetching}
                    onClick={() => void listQuery.refetch()}
                  >
                    다시 시도
                  </Button>
                }
              />
            )}
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-heading-3">등록한 스펙</h2>
              <p className="text-label text-content-secondary">
                {certifications.length}개
                {certifications.length > 0
                  ? ` · 기준일 ${kstTodayLabel()} (KST)`
                  : ''}
              </p>
            </div>

            {certifications.length === 0 ? (
              <EmptyState
                title="등록된 스펙이 없어요"
                description="자격증이나 어학 성적을 등록할 수 있어요."
                actions={
                  <CertificationFormDialog
                    trigger={<Button>스펙 등록</Button>}
                    pending={createMutation.isPending}
                    onSubmit={(draft) => save(draft)}
                  />
                }
              />
            ) : (
              <div className="overflow-x-auto rounded-card border border-line">
                <div
                  className={`hidden bg-surface-page text-label text-content-secondary md:grid ${specsTableColumns}`}
                >
                  <span className="px-4 py-3">시험·자격명</span>
                  <span className="px-4 py-3">발급 기관</span>
                  <span className="px-4 py-3 text-center whitespace-nowrap">
                    등급·점수
                  </span>
                  <span className="px-4 py-3 text-center whitespace-nowrap">
                    취득일
                  </span>
                  <span className="px-4 py-3 text-center whitespace-nowrap">
                    만료일
                  </span>
                  <span className="px-4 py-3 text-center whitespace-nowrap">
                    만료까지
                  </span>
                  <span className="px-4 py-3 text-center whitespace-nowrap">
                    관리
                  </span>
                </div>
                {certifications.map((certification, index) => {
                  const remaining = expiryRemainingLabel(certification);
                  return (
                    <article
                      key={certification.id}
                      className={`border-line p-4 md:grid md:min-h-16 md:items-center md:border-t md:p-0 ${specsTableColumns} ${
                        index === 0 ? '' : 'border-t'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3 md:block md:px-4 md:py-4">
                        <h3 className="text-emphasis break-words">
                          {certification.name}
                        </h3>
                        <p
                          className={
                            remaining.emphasize
                              ? 'shrink-0 text-label text-brand-subtle-foreground md:hidden'
                              : 'shrink-0 text-body-small text-content-secondary md:hidden'
                          }
                        >
                          {remaining.text}
                        </p>
                      </div>
                      <p className="mt-1 text-body-small text-content-secondary md:mt-0 md:px-4 md:py-4 md:text-content-primary">
                        <span className="md:hidden">
                          {[certification.issuer, certification.scoreOrGrade]
                            .filter(Boolean)
                            .join(' · ') || '발급 기관·등급 없음'}
                        </span>
                        <span className="hidden break-words md:inline">
                          {certification.issuer ?? '—'}
                        </span>
                      </p>
                      <p className="hidden text-body-small md:block md:px-4 md:py-4 md:text-center">
                        {certification.scoreOrGrade ?? '—'}
                      </p>
                      <p className="mt-3 text-body-small md:mt-0 md:px-4 md:py-4 md:text-center md:whitespace-nowrap">
                        <span className="mr-2 text-caption text-content-secondary md:hidden">
                          취득일
                        </span>
                        {certification.acquiredAt
                          ? formatDate(certification.acquiredAt)
                          : '—'}
                      </p>
                      <p className="mt-1 text-body-small md:mt-0 md:px-4 md:py-4 md:text-center md:whitespace-nowrap">
                        <span className="mr-2 text-caption text-content-secondary md:hidden">
                          만료일
                        </span>
                        {expiryDateLabel(certification)}
                      </p>
                      <p
                        className={
                          remaining.emphasize
                            ? 'hidden text-label text-brand-subtle-foreground md:block md:px-4 md:py-4 md:text-center'
                            : 'hidden text-body-small text-content-secondary md:block md:px-4 md:py-4 md:text-center'
                        }
                      >
                        {remaining.text}
                      </p>
                      <div className="mt-3 md:mt-0 md:px-4 md:py-3">
                        <CertificationActions
                          certification={certification}
                          pending={updateMutation.isPending}
                          deletePending={deleteMutation.isPending}
                          onSave={(draft) => save(draft, certification)}
                          onDelete={() => remove(certification.id)}
                        />
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {pending && <span className="sr-only">스펙을 저장하는 중</span>}
    </div>
  );
}
