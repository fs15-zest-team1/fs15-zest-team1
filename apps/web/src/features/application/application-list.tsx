'use client';

import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { useFragment as readFragment } from '@/gql/fragment-masking';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { ApplicationBoard } from './application-board';
import {
  ApplicationBoardEmpty,
  ApplicationBoardError,
  ApplicationBoardLoading,
} from './application-board-states';
import { ApplicationCardFragment } from './fragments';
import { ApplicationsQuery } from './queries';

// Application.jobPosting이 공개되기 전까지 쓰는 임시 문구다.
const PENDING_JOB_POSTING = {
  companyName: '회사명 준비 중',
  positionTitle: '직무 정보 준비 중',
};

export function ApplicationList() {
  const { data, isPending, isFetching, refetch } = useQuery({
    queryKey: queryKeys.applications,
    queryFn: ({ signal }) =>
      graphqlClient.request({ document: ApplicationsQuery, signal }),
  });

  if (isPending) return <ApplicationBoardLoading />;
  // 다시 불러오기에 실패해도 이미 받은 목록은 그대로 보여 준다.
  if (!data) {
    return (
      <ApplicationBoardError
        action={
          <Button
            variant="secondary"
            loading={isFetching}
            onClick={() => void refetch()}
          >
            다시 시도
          </Button>
        }
      />
    );
  }

  const applications = readFragment(
    ApplicationCardFragment,
    data.applications,
  ).map((application) => ({ ...application, ...PENDING_JOB_POSTING }));

  if (applications.length === 0) return <ApplicationBoardEmpty />;

  // 목록을 받은 뒤(브라우저)에만 현재 시각을 읽는다.
  return (
    <ApplicationBoard
      applications={applications}
      today={new Date().toISOString()}
      getHref={(application) => `/applications/${application.id}`}
    />
  );
}
