'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { useFragment } from '@/gql';
import { useSessionStatus } from '@/lib/session';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { Badge } from '@/components/ui/badge';
import { jobError } from '../../applications/new/job-errors';
import { roles } from '../../applications/new/job-draft';
import { Deadline } from '../public-job-cards';
import { ImportJob } from '../import-job';
import { PublicJobDetail, PublicCardFields } from '../public-job-operations';

function originalLink(raw: string | null) {
  if (!raw || !URL.canParse(raw)) return null;
  const url = new URL(raw);
  return ['https:', 'http:'].includes(url.protocol) &&
    !url.username &&
    !url.password
    ? url.href
    : null;
}

export default function Page() {
  const { externalJobId: id } = useParams<{ externalJobId: string }>();
  const status = useSessionStatus();
  const result = useQuery({
    queryKey: queryKeys.publicJob(id, status === 'member' ? 'member' : 'guest'),
    queryFn: ({ signal }) =>
      graphqlClient.request({
        document: PublicJobDetail,
        variables: { id },
        signal,
      }),
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
  const detail = result.data?.publicJobPosting;
  const job = useFragment(PublicCardFields, detail);
  const { code } = jobError(result.error, '');
  const missing = code === 'NOT_FOUND' || code === 'VALIDATION_ERROR';
  const url = originalLink(detail?.originalUrl ?? null);
  return (
    <div className="mx-auto max-w-3xl space-y-5 text-content-primary [overflow-wrap:anywhere]">
      <Link
        className="inline-flex min-h-control-hit items-center gap-2 text-label text-action-primary hover:underline"
        href="/jobs"
      >
        <ArrowLeft aria-hidden className="size-4" />
        공고 목록으로
      </Link>
      {result.isPending ? (
        <Spinner label="공고를 불러오고 있어요." />
      ) : result.isError || !job || !detail ? (
        <ErrorState
          title={
            missing ? '공고를 찾을 수 없어요.' : '공고를 불러오지 못했어요.'
          }
          actions={
            !missing && (
              <Button onClick={() => void result.refetch()}>다시 시도</Button>
            )
          }
        />
      ) : (
        <article className="space-y-6 rounded-panel border border-line bg-surface-default p-5 md:p-8">
          <header className="space-y-3">
            <p className="text-body text-content-secondary">
              {job.companyName}
            </p>
            <h1 className="text-page-title">{job.title}</h1>
            <div className="flex flex-wrap items-center gap-2">
              {job.roleCategory && (
                <Badge variant="accent">{roles[job.roleCategory]}</Badge>
              )}
              {job.employmentType && <Badge>{job.employmentType}</Badge>}
              {job.location && <Badge>{job.location}</Badge>}
              <span className="text-label text-content-secondary">
                <Deadline value={job.deadlineAt} />
              </span>
            </div>
          </header>
          <div className="space-y-2 border-t border-line pt-6">
            <h2 className="text-heading-3">공고 내용</h2>
            <p className="whitespace-pre-line text-body">
              {detail.summaryText?.trim() || '등록된 공고 내용이 없습니다.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-label text-action-primary">
            {url && (
              <a
                className="inline-flex items-center gap-1 hover:underline"
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                공고 원문 보기
                <ArrowUpRight aria-hidden className="size-4" />
                <span className="sr-only">새 탭</span>
              </a>
            )}
            <ImportJob
              key={job.id}
              id={job.id}
              existingId={detail.importedApplicationId}
            />
          </div>
        </article>
      )}
    </div>
  );
}
