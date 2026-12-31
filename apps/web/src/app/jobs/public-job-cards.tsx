'use client';

import Link from 'next/link';
import { ArrowRight, CalendarDays, MapPin } from 'lucide-react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { Spinner } from '@/components/ui/spinner';
import { useFragment } from '@/gql';
import type { JobRoleCategory, PublicCardFieldsFragment } from '@/gql/graphql';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { roles } from '../applications/new/job-draft';
import { PublicCardFields, PublicJobs } from './public-job-operations';

export function Deadline({ value }: { value: unknown }) {
  const time = typeof value === 'string' ? Date.parse(value) : NaN;
  if (!Number.isFinite(time)) return <span>마감일 미정</span>;
  return (
    <time dateTime={new Date(time).toISOString()}>
      {new Date(time).toLocaleDateString('ko-KR', {
        timeZone: 'Asia/Seoul',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })}{' '}
      마감
    </time>
  );
}

function JobCard({ job }: { job: PublicCardFieldsFragment }) {
  return (
    <li className="min-w-0">
      <Link
        href={'/jobs/' + job.id}
        className="group flex h-full flex-col gap-4 rounded-panel border border-line bg-surface-default p-5 text-content-primary transition-colors [overflow-wrap:anywhere] hover:border-action-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action-primary md:p-6"
      >
        <div className="flex flex-wrap items-center gap-2">
          {job.roleCategory && (
            <Badge variant="accent">{roles[job.roleCategory]}</Badge>
          )}
          {job.employmentType && <Badge>{job.employmentType}</Badge>}
          <ArrowRight
            aria-hidden
            className="ml-auto size-5 text-action-primary"
          />
        </div>
        <div className="grow">
          <p className="text-body-small text-content-secondary">
            {job.companyName}
          </p>
          <p className="mt-1 text-heading-3 group-hover:underline">
            {job.title}
          </p>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-line pt-4 text-body-small text-content-secondary">
          {job.location && (
            <span className="flex items-center gap-1.5">
              <MapPin className="size-4 shrink-0" aria-hidden />
              {job.location}
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <CalendarDays aria-hidden className="size-4 shrink-0" />
            <Deadline value={job.deadlineAt} />
          </span>
        </div>
      </Link>
    </li>
  );
}

type Props = {
  query?: string;
  role?: JobRoleCategory;
  limit: number;
  preview?: boolean;
  onReset?: () => void;
};

export function PublicJobCards({
  query = '',
  role,
  limit,
  preview = false,
  onReset,
}: Props) {
  const jobs = useInfiniteQuery({
    queryKey: queryKeys.publicJobs(query, role ?? '', limit),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => {
      const { publicJobPostings } = await graphqlClient.request({
        document: PublicJobs,
        variables: {
          filter: {
            query: query || null,
            roleCategory: role ?? null,
            limit,
            cursor: pageParam,
            includeExpired: false,
          },
        },
        signal,
      });
      return publicJobPostings;
    },
    getNextPageParam: (page) => (page.hasNextPage ? page.nextCursor : null),
    retry: false,
  });
  const cards = useFragment(
    PublicCardFields,
    jobs.data?.pages.flatMap((page) => page.items) ?? [],
  );
  if (jobs.isPending)
    return (
      <div className="flex justify-center py-10">
        <Spinner label="공개 채용 공고를 불러오고 있어요." />
      </div>
    );
  if (!jobs.data || (!cards.length && jobs.isError))
    return (
      <ErrorState
        title="공고를 불러오지 못했어요."
        actions={<Button onClick={() => void jobs.refetch()}>다시 시도</Button>}
      />
    );
  if (!cards.length)
    return (
      <EmptyState
        title={
          query || role
            ? '조건에 맞는 공고가 없어요.'
            : '현재 모집 중인 공고가 없어요.'
        }
        description={
          query || role
            ? '검색어나 직군을 바꿔 보세요.'
            : '새로운 공고가 등록되면 이곳에 표시됩니다.'
        }
        actions={
          (query || role) &&
          onReset && (
            <Button variant="secondary" onClick={onReset}>
              검색 조건 초기화
            </Button>
          )
        }
      />
    );
  return (
    <div className="space-y-5">
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(preview ? cards.slice(0, limit) : cards).map((job) => (
          <JobCard key={job.id} job={job} />
        ))}
      </ul>
      {jobs.isError && (
        <InlineFeedback
          variant="warning"
          title={
            jobs.isFetchNextPageError
              ? '추가 공고를 불러오지 못했어요.'
              : '최신 공고를 불러오지 못했어요.'
          }
          actions={
            <Button
              variant="secondary"
              onClick={() =>
                jobs.isFetchNextPageError
                  ? void jobs.fetchNextPage()
                  : void jobs.refetch()
              }
            >
              다시 시도
            </Button>
          }
        />
      )}
      {!preview && jobs.hasNextPage && !jobs.isError && (
        <div className="text-center">
          <Button
            variant="secondary"
            loading={jobs.isFetchingNextPage}
            onClick={() => void jobs.fetchNextPage()}
          >
            공고 더 보기
          </Button>
        </div>
      )}
    </div>
  );
}
