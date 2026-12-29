'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertDialog, AlertDialogAction } from '@/components/ui/dialog';
import { Pencil, ArrowUpRight } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { DeleteJob, GetJob, UpdateJob } from '../../new/job-operations';
import { jobError } from '../../new/job-errors';
import { JobForbidden } from '../../new/job-access';
import { JobDetailSkeleton } from './job-detail-skeleton';
import { ReviewForm } from '../../new/review-form';
import {
  roles,
  sections,
  sectionKeys,
  reviewedJob,
  toDraft,
  type Draft,
} from '../../new/job-draft';
import { useReviewExit } from '../../new/use-review-exit';

const panel =
  'min-w-0 space-y-4 rounded-panel border border-line bg-surface-default p-5 md:p-6';
const link =
  'text-label text-brand-subtle-foreground underline underline-offset-4';

export function JobDetail({ appId }: { appId: string }) {
  const cache = useQueryClient();
  const router = useRouter();
  const started = useRef(false);
  const remove = useMutation({
    retry: false,
    mutationFn: async (id: string) => {
      const result = await graphqlClient.request(DeleteJob, { id });
      if (!result.deleteJobPosting) throw new Error('Delete failed');
    },
    onSuccess: () => {
      // Clear stale details, lists and calendar data before returning to the inbox.
      cache.removeQueries({
        queryKey: queryKeys.applications,
        type: 'inactive',
      });
      cache.removeQueries({ queryKey: queryKeys.application(appId) });
      void cache.invalidateQueries({ queryKey: queryKeys.applications });
      router.replace('/applications');
    },
    onError: (error) => {
      if (jobError(error, '').code === 'NOT_FOUND')
        void cache.invalidateQueries({ queryKey: queryKeys.applications });
    },
    onSettled: () => {
      started.current = false;
    },
  });
  const [edit, setEdit] = useState<{
    id: string;
    original: Draft;
    value: Draft;
  }>();
  const [saved, setSaved] = useState(false);
  const query = useQuery({
    queryKey: queryKeys.jobPosting(appId),
    queryFn: ({ signal }) =>
      graphqlClient.request({ document: GetJob, variables: { appId }, signal }),
    staleTime: 0,
  });
  const save = useMutation({
    retry: false,
    mutationFn: async ({ id, original, value }: NonNullable<typeof edit>) => {
      const fields = reviewedJob(value);
      // Preserve untouched fields (including seconds on an existing deadline).
      const changed = Object.entries(fields).filter(([key]) => {
        const name = key === 'deadlineAt' ? 'deadline' : (key as keyof Draft);
        return original[name] !== value[name];
      });
      if (!changed.length) return;
      await graphqlClient.request(UpdateJob, {
        id,
        input: Object.fromEntries(changed),
      });
    },
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: queryKeys.applications });
      setEdit(undefined);
      setSaved(true);
    },
    onSettled: () => {
      started.current = false;
    },
  });
  const error = jobError(query.error, '공고를 불러오지 못했어요.');
  const missing = error.code === 'NOT_FOUND';
  const denied = error.code === 'FORBIDDEN' || error.code === 'UNAUTHENTICATED';
  const exit = useReviewExit(
    Boolean(edit) && !denied && !query.isPending && !remove.isSuccess,
    () => {
      save.reset();
      setEdit(undefined);
    },
    save.isPending,
  );
  const failure = save.error
    ? jobError(save.error, '수정하지 못했어요. 다시 시도해 주세요.')
    : undefined;
  if (error.code === 'FORBIDDEN') return <JobForbidden />;
  if (error.code === 'UNAUTHENTICATED')
    return <InlineFeedback variant="error" title="로그인이 필요해요." />;
  if (remove.isSuccess)
    return <p role="status">공고를 삭제했어요. 지원함으로 이동합니다.</p>;
  if (query.isPending) return <JobDetailSkeleton />;
  if (!query.data || missing)
    return (
      <>
        <InlineFeedback
          variant="error"
          title={missing ? '공고를 찾을 수 없어요.' : error.message}
          actions={
            missing ? (
              <Link className={link} href="/applications">
                지원함으로 돌아가기
              </Link>
            ) : (
              <Button onClick={() => void query.refetch()}>다시 시도</Button>
            )
          }
        />
        {exit.dialog}
      </>
    );
  const { jobPosting: job, isClosed } = query.data.application;
  const detailHref = '/applications/' + appId;
  const url =
    job.sourceUrl &&
    /^https?:\/\//i.test(job.sourceUrl) &&
    URL.canParse(job.sourceUrl)
      ? job.sourceUrl
      : null;
  const deadline =
    typeof job.deadlineAt === 'string'
      ? new Date(job.deadlineAt).toLocaleString('ko-KR')
      : null;
  if (edit)
    return (
      <div className="mx-auto max-w-6xl space-y-5 pb-6">
        <PageHeader
          title="공고 수정"
          description="마감 일시를 변경하면 전형 일정의 서류 마감도 함께 변경됩니다."
        />
        {failure && <InlineFeedback variant="error" title={failure.message} />}
        <ReviewForm
          editing
          draft={edit.value}
          saving={save.isPending}
          serverErrors={failure?.fieldErrors}
          onChange={(value) => {
            save.reset();
            setEdit({ ...edit, value });
          }}
          onSave={() => {
            if (!started.current) {
              started.current = true;
              save.mutate(edit);
            }
          }}
          onBack={exit.ask}
        />
        {exit.dialog}
      </div>
    );
  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-6">
      <PageHeader
        title={job.positionTitle}
        description={job.companyName}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!isClosed && (
              <Button
                disabled={remove.isPending}
                variant="secondary"
                leadingIcon={<Pencil />}
                onClick={() => {
                  const original = toDraft(job, job.rawContent, job.sourceUrl);
                  remove.reset();
                  setEdit({ id: job.id, original, value: original });
                  setSaved(false);
                }}
              >
                공고 수정
              </Button>
            )}
            <AlertDialog
              trigger={
                <Button
                  variant="tertiary"
                  loading={remove.isPending}
                  loadingLabel="삭제 중…"
                  className="text-status-negative-strong"
                >
                  공고 삭제
                </Button>
              }
              title="공고와 지원 건을 삭제할까요?"
              description={`${job.companyName} · ${job.positionTitle} 공고와 지원 건이 함께 삭제됩니다. 연결된 일정, 자기소개서, 면접 기록은 더 이상 볼 수 없어요. 삭제 후에는 되돌릴 수 없습니다.`}
              actions={
                <AlertDialogAction asChild>
                  <Button
                    variant="secondary"
                    className="[&>span]:bg-status-negative/12! [&>span]:text-status-negative-strong!"
                    onClick={() => {
                      if (started.current) return;
                      started.current = true;
                      setSaved(false);
                      remove.mutate(job.id);
                    }}
                  >
                    함께 삭제
                  </Button>
                </AlertDialogAction>
              }
            />
          </div>
        }
      />
      {remove.error && (
        <InlineFeedback
          variant="error"
          title={
            jobError(remove.error, '삭제하지 못했어요. 다시 시도해 주세요.')
              .message
          }
        />
      )}
      {query.error ? (
        <InlineFeedback
          variant="warning"
          title="최신 정보를 불러오지 못했어요."
          actions={
            <Button onClick={() => void query.refetch()}>다시 시도</Button>
          }
        />
      ) : (
        saved && <InlineFeedback variant="success" title="공고를 저장했어요." />
      )}
      {isClosed && (
        <InlineFeedback title="종료된 지원 건의 공고는 수정할 수 없어요. 공고와 지원 건은 함께 삭제할 수 있습니다." />
      )}
      <section className={panel} aria-label="채용 정보">
        <div className="flex flex-wrap items-center gap-4">
          <span className="rounded-control bg-brand-subtle px-3 py-1 text-label text-brand-subtle-foreground">
            {roles[job.roleCategory]}
          </span>
          <span className="text-body-small">
            {deadline ? deadline + ' 마감' : '마감일 미정'}
          </span>
          {url && (
            <a
              className={link + ' inline-flex items-center gap-1'}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
            >
              원문 열기
              <ArrowUpRight size={15} />
            </a>
          )}
        </div>
        <div className="flex flex-wrap gap-5">
          <Link href={detailHref} className={link}>
            지원 건 보기
          </Link>
          <Link href={detailHref + '/schedules'} className={link}>
            전형 일정 보기
          </Link>
        </div>
      </section>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className={panel}>
          {sectionKeys.map((key) => (
            <div className="space-y-2" key={key}>
              <h2 className="text-heading-3">{sections[key]}</h2>
              {job[key].length ? (
                <ul className="list-disc space-y-1 pl-5 wrap-anywhere">
                  {job[key].map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-body-small text-content-secondary">
                  등록된 내용이 없어요.
                </p>
              )}
            </div>
          ))}
        </section>
        <section className={panel}>
          <h2 className="text-heading-3">공고 원문</h2>
          <p className="whitespace-pre-wrap wrap-anywhere">{job.rawContent}</p>
        </section>
      </div>
    </div>
  );
}
