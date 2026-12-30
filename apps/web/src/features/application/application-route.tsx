'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClientError } from 'graphql-request';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { useFragment as readFragment } from '@/gql/fragment-masking';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { ApplicationDetail } from './application-detail';
import {
  ApplicationDetailError,
  ApplicationDetailLoading,
  ApplicationNotFound,
} from './application-detail-states';
import { ApplicationSchedules } from './application-schedules';
import type {
  JobSummary,
  PreparationItem,
  PreparationSummary,
} from './detail-types';
import { ApplicationDetailFragment } from './fragments';
import {
  CreateScheduleMutation,
  DeleteApplicationMutation,
  DeleteScheduleMutation,
  TransitionStatusMutation,
  UpdateNotesMutation,
  UpdateScheduleMutation,
} from './mutations';
import {
  ApplicationCoverLetterStateQuery,
  ApplicationDetailQuery,
} from './queries';
import type { ScheduleActions } from './schedule-form-dialog';

// 화면에서 아직 읽지 않는 공고 정보와 갭 분석에 쓰는 임시 문구다.
const PENDING_JOB_INFO = {
  summary: '등록한 공고 내용은 상세에서 확인할 수 있어요.',
  details: [],
};

const COVER_LETTER_DESCRIPTION =
  '이 공고에 맞춘 문항별\n자기소개서를 작성해요.';

/**
 * 종료된 지원 건은 읽기만 할 수 있어 보기로 안내한다.
 * 문항 수를 아직 모르면 어느 상태에서도 맞는 문구를 보여준다.
 */
function coverLetterItem(
  count: number | undefined,
  isClosed: boolean,
): PreparationItem {
  const description = COVER_LETTER_DESCRIPTION;
  if (isClosed) return { description, actionLabel: '자기소개서 보기' };
  if (count === undefined)
    return { description, actionLabel: '자기소개서 작성' };
  if (count === 0) return { description, actionLabel: '작성 시작' };
  return {
    badge: '작성 중',
    inProgress: true,
    description,
    actionLabel: '작성 계속',
  };
}

const PENDING_PREPARATION: Pick<PreparationSummary, 'gapAnalysis'> = {
  gapAnalysis: {
    badge: '준비 중',
    description: '공고 요건과 내 경험을\n비교해 보세요.',
    actionLabel: '갭 분석 시작',
  },
};

const DELETE_FAILURE = '삭제하지 못했어요. 잠시 후 다시 시도해 주세요.';
const FAILURE = '저장하지 못했어요. 잠시 후 다시 시도해 주세요.';

function errorCode(error: unknown) {
  if (!(error instanceof ClientError)) return undefined;
  return error.response.errors?.[0]?.extensions?.code;
}

/** 서버가 사유를 알려 준 오류는 그대로 보여 주고, 나머지는 공통 문구를 쓴다. */
function failureMessage(error: unknown, fallback = FAILURE) {
  const code = errorCode(error);
  if (
    !(error instanceof ClientError) ||
    !code ||
    code === 'INTERNAL_SERVER_ERROR'
  )
    return fallback;
  const reason = error.response.errors?.[0];
  // 입력 검증 오류의 구체적인 사유는 fieldErrors에만 담긴다.
  const details = Object.values(
    (reason?.extensions?.fieldErrors ?? {}) as Record<string, string>,
  );
  return details.length > 0
    ? [...new Set(details)].join(' ')
    : (reason?.message ?? fallback);
}

export type ApplicationRouteProps = {
  applicationId: string;
  view: 'detail' | 'schedules';
};

export function ApplicationRoute({
  applicationId,
  view,
}: ApplicationRouteProps) {
  const queryClient = useQueryClient();
  const { data, error, isPending, isFetching, refetch } = useQuery({
    queryKey: queryKeys.application(applicationId),
    queryFn: ({ signal }) =>
      graphqlClient.request({
        document: ApplicationDetailQuery,
        variables: { id: applicationId },
        signal,
      }),
  });

  // 작성하고 돌아오면 바로 반영되도록 들어올 때마다 다시 읽는다.
  const coverLetters = useQuery({
    queryKey: queryKeys.coverLetterState(applicationId),
    refetchOnMount: 'always',
    queryFn: ({ signal }) =>
      graphqlClient.request({
        document: ApplicationCoverLetterStateQuery,
        variables: { applicationId },
        signal,
      }),
    enabled: view === 'detail',
  });
  const router = useRouter();
  const deleting = useRef(false);
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);
  const remove = useMutation({
    retry: false,
    mutationFn: () =>
      graphqlClient.request(DeleteApplicationMutation, { id: applicationId }),
    onSuccess: async () => {
      // 삭제 전에 보낸 조회가 늦게 도착해 지운 건을 되살리지 않도록 먼저 끊는다.
      await queryClient.cancelQueries({ queryKey: queryKeys.applications });
      // 보고 있지 않은 목록·일정 캐시를 버린다.
      queryClient.removeQueries({
        queryKey: queryKeys.applications,
        type: 'inactive',
      });
      // 응답을 기다리는 사이 다른 화면으로 갔으면, 그 화면이 삭제한
      // 건을 계속 보여 주지 않도록 상세는 비우고 목록·일정은 다시 읽는다.
      if (left.current) {
        void queryClient.resetQueries({
          queryKey: queryKeys.application(applicationId),
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.applications,
        });
        return;
      }
      queryClient.removeQueries({
        queryKey: queryKeys.application(applicationId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.applications,
        refetchType: 'none',
      });
    },
    // 반영 여부가 불확실할 수 있어 서버 상태를 다시 읽는다.
    onError: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.applications }),
    onSettled: () => {
      deleting.current = false;
    },
  });

  // 화면을 떠난 사이 삭제가 끝났으면 effect가 돌지 않고, 뒤로 가서 이 화면이
  // 다시 보일 때 지원함으로 옮긴다.
  useEffect(() => {
    if (remove.isSuccess) router.replace('/applications');
  }, [remove.isSuccess, router]);

  const code = errorCode(error);
  if (remove.isSuccess) {
    return <p role="status">지원 건을 삭제했어요. 지원함으로 이동합니다.</p>;
  }
  // 삭제됐거나 남의 지원 건이면 이전에 받은 내용도 보여 주지 않는다.
  if (code === 'NOT_FOUND' || code === 'FORBIDDEN') {
    return (
      <ApplicationNotFound
        action={
          <Link href="/applications" className="text-label underline">
            지원함으로 돌아가기
          </Link>
        }
      />
    );
  }
  if (isPending) return <ApplicationDetailLoading />;
  if (!data) {
    return (
      <ApplicationDetailError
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

  const application = readFragment(ApplicationDetailFragment, data.application);
  const { companyName, positionTitle } = data.application.jobPosting;
  const job: JobSummary = { ...PENDING_JOB_INFO, companyName, positionTitle };

  // 상세·목록·내 일정이 같은 지원 데이터를 쓰므로 함께 다시 불러온다.
  const reload = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.applications });

  async function run(request: () => Promise<unknown>) {
    try {
      await request();
    } catch (failure) {
      // 반영 여부가 불확실할 수 있어 서버 상태를 다시 읽는다.
      await reload();
      return failureMessage(failure);
    }
    await reload();
  }

  const actions: ScheduleActions = {
    onCreate: (input) =>
      run(() =>
        graphqlClient.request(CreateScheduleMutation, {
          applicationId,
          input,
        }),
      ),
    onUpdate: (id, input) =>
      run(() => graphqlClient.request(UpdateScheduleMutation, { id, input })),
    onDelete: (id) =>
      run(() => graphqlClient.request(DeleteScheduleMutation, { id })),
  };
  // 저장 뒤 다시 읽기에 실패하면 화면이 이전 내용이므로 알린다.
  const notice = error ? (
    <InlineFeedback
      variant="error"
      title="최신 내용을 불러오지 못했어요."
      description="지금 보이는 내용은 이전 상태일 수 있어요."
      actions={
        <Button
          variant="secondary"
          loading={isFetching}
          onClick={() => void refetch()}
        >
          다시 시도
        </Button>
      }
    />
  ) : undefined;
  // 데이터를 받은 뒤(브라우저)에만 현재 시각을 읽는다.
  const today = new Date().toISOString();

  if (view === 'schedules') {
    return (
      <ApplicationSchedules
        {...actions}
        notice={notice}
        application={application}
        job={job}
        today={today}
      />
    );
  }
  return (
    <ApplicationDetail
      {...actions}
      notice={
        remove.error ? (
          <>
            <InlineFeedback
              variant="error"
              title={failureMessage(remove.error, DELETE_FAILURE)}
            />
            {notice}
          </>
        ) : (
          notice
        )
      }
      onDeleteApplication={() => {
        if (deleting.current) return;
        deleting.current = true;
        remove.mutate();
      }}
      pendingLinks
      application={application}
      job={job}
      preparation={{
        ...PENDING_PREPARATION,
        coverLetter: coverLetterItem(
          coverLetters.data?.coverLetters?.length,
          application.isClosed,
        ),
      }}
      today={today}
      onTransition={(toStatus, memo) =>
        run(() =>
          graphqlClient.request(TransitionStatusMutation, {
            id: applicationId,
            toStatus,
            memo,
          }),
        )
      }
      onSaveNotes={(notes) =>
        run(() =>
          graphqlClient.request(UpdateNotesMutation, {
            id: applicationId,
            notes,
          }),
        )
      }
    />
  );
}
