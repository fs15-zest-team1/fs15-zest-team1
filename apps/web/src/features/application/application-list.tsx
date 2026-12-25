'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useFragment as readFragment } from '@/gql/fragment-masking';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { ApplicationBoard } from './application-board';
import {
  ApplicationBoardEmpty,
  ApplicationBoardError,
  ApplicationBoardLoading,
  ApplicationNoResults,
} from './application-board-states';
import {
  type ApplicationView,
  EMPTY_FILTERS,
  toFilterInput,
} from './application-filters';
import { ApplicationRows } from './application-rows';
import { ApplicationToolbar } from './application-toolbar';
import { ApplicationCardFragment } from './fragments';
import { ApplicationsQuery } from './queries';

// Application.jobPosting이 공개되기 전까지 쓰는 임시 문구다.
const PENDING_JOB_POSTING = {
  companyName: '회사명 준비 중',
  positionTitle: '직무 정보 준비 중',
};

const SEARCH_DELAY_MS = 300;

export function ApplicationList() {
  const [view, setView] = useState<ApplicationView>('board');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  // 글자마다 요청하지 않도록 입력이 잠시 멈춘 뒤의 검색어를 쓴다.
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.query), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [filters.query]);

  const filter = toFilterInput({ ...filters, query: search }, view);
  const { data, isPending, isPlaceholderData, isFetching, refetch } = useQuery({
    queryKey: [...queryKeys.applications, 'list', filter ?? {}],
    queryFn: ({ signal }) =>
      graphqlClient.request({
        document: ApplicationsQuery,
        variables: { filter },
        signal,
      }),
    placeholderData: keepPreviousData,
  });

  const retry = (
    <Button
      variant="secondary"
      loading={isFetching}
      onClick={() => void refetch()}
    >
      다시 시도
    </Button>
  );

  // 조건을 바꾼 직후에는 직전 조건의 결과가 남아 있다. 직전이 0건이었다면
  // 빈 지원함이나 결과 없음으로 판단하지 않고 새 응답을 기다린다.
  const waiting = isPlaceholderData && data?.applications.length === 0;

  if (!filter) {
    if (isPending) return <ApplicationBoardLoading />;
    // 다시 불러오기에 실패해도 이미 받은 목록은 그대로 보여 준다.
    if (!data) return <ApplicationBoardError action={retry} />;
    if (data.applications.length === 0 && !waiting) {
      return <ApplicationBoardEmpty />;
    }
  }

  const applications =
    data && !waiting
      ? readFragment(ApplicationCardFragment, data.applications).map(
          (application) => ({ ...application, ...PENDING_JOB_POSTING }),
        )
      : undefined;

  function renderResult() {
    if (!applications) {
      return isPending || waiting ? (
        <ApplicationBoardLoading />
      ) : (
        <ApplicationBoardError action={retry} />
      );
    }
    if (applications.length === 0) {
      return (
        <ApplicationNoResults
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setFilters(EMPTY_FILTERS);
                setSearch('');
              }}
            >
              검색 조건 초기화
            </Button>
          }
        />
      );
    }
    const Results = view === 'board' ? ApplicationBoard : ApplicationRows;
    // 목록을 받은 뒤(브라우저)에만 현재 시각을 읽는다.
    return (
      <Results
        applications={applications}
        today={new Date().toISOString()}
        getHref={(application) => `/applications/${application.id}`}
      />
    );
  }

  return (
    <div className="space-y-4">
      <ApplicationToolbar
        view={view}
        onViewChange={setView}
        filters={filters}
        onFiltersChange={setFilters}
        count={applications?.length}
        filtered={Boolean(filter)}
        statusCounts={data?.applicationStats.byStatus}
      />
      {renderResult()}
    </div>
  );
}
