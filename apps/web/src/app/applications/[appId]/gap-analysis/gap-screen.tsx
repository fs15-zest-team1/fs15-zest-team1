'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  type MutationState,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { Spinner } from '@/components/ui/spinner';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import {
  AiConsentDeclinedError,
  useWithAiConsent,
} from '@/components/ai-consent';
import { useFragment } from '@/gql';
import type { GetJobGapQuery } from '@/gql/graphql';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { jobError } from '../../new/job-errors';
import { JobForbidden } from '../../new/job-access';
import { GapFields, GetJobGap, RunJobGap } from './gap-operations';
import { GapResult } from './gap-result';
import { coverLetterSelection } from './cover-letter-selection';

// The error response does not include the version analyzed by the server.
// Keep the first successful post-error read with its attempt across remounts.
class GapAttempt {
  needsJobVersion = false;
  confirmedJobVersion?: number;

  confirmVersion(value: unknown) {
    if (typeof value !== 'string') return;
    const version = Date.parse(value);
    if (Number.isFinite(version)) this.confirmedJobVersion ??= version;
  }
}

function nextKstMidnight(startedAt: number) {
  const day = 86_400_000;
  return startedAt + day - ((startedAt + 9 * 3_600_000) % day);
}

// Expire the displayed balance even when the mutation outlives its screen.
function useCurrentQuota(
  balance: number | undefined,
  resetAt: number | undefined,
) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (resetAt === undefined || resetAt <= now) return;
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.max(0, resetAt - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [now, resetAt]);
  return resetAt !== undefined && resetAt > now ? balance : undefined;
}

function analysisTime(value: unknown) {
  if (typeof value !== 'string') return undefined;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return undefined;
  return date.toLocaleString('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
}

export function GapScreen({
  appId,
  pendingCoverLetters = false,
}: {
  appId: string;
  pendingCoverLetters?: boolean;
}) {
  const router = useRouter();
  const withAiConsent = useWithAiConsent();
  const cache = useQueryClient();
  const [selected, setSelected] = useState<string[]>([]);
  const selectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (selected.length) selectionRef.current?.focus();
  }, [selected]);
  const key = queryKeys.jobGapAnalysis(appId);
  const mutation = { mutationKey: key, exact: true };
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal, queryKey }) => {
      // A read already in flight when validation fails is not a recovery read.
      const attempt = cache
        .getMutationCache()
        .findAll({ mutationKey: queryKey, exact: true })
        .at(-1)?.state.context;
      const recovery =
        attempt instanceof GapAttempt && attempt.needsJobVersion
          ? attempt
          : undefined;
      const data = await graphqlClient.request({
        document: GetJobGap,
        variables: { appId },
        signal,
      });
      if (!signal.aborted)
        recovery?.confirmVersion(data.application.jobPosting.updatedAt);
      return data;
    },
    retry: false,
    staleTime: 0,
  });
  const result = useFragment(GapFields, query.data?.jobGapAnalysis);
  // The application prefix includes GetJobGap and its current experience list.
  const refreshApplication = () =>
    cache.invalidateQueries({ queryKey: queryKeys.application(appId) });
  const run = useMutation({
    mutationKey: key,
    // A returning screen reads the cache without attaching an observer to
    // the original mutation. Retain it for one quota day, even after unmount.
    gcTime: 24 * 60 * 60 * 1000,
    onMutate: () => new GapAttempt(),
    retry: false,
    mutationFn: () =>
      withAiConsent(async () => {
        // Consent can resume the request on the next KST day.
        const startedAt = Date.now();
        const response = await graphqlClient.request(RunJobGap, { appId });
        return { ...response, startedAt };
      }),
    onSuccess: async ({ runJobGapAnalysis }) => {
      await cache.cancelQueries({ queryKey: key });
      cache.setQueryData<GetJobGapQuery>(
        key,
        (previous) =>
          previous && {
            ...previous,
            jobGapAnalysis: runJobGapAnalysis.gapAnalysis,
          },
      );
      setSelected([]);
      await refreshApplication();
    },
    onError: async (error, _variables, attempt) => {
      const { code, fieldErrors } = jobError(error, '');
      if (
        code === 'NOT_FOUND' ||
        code === 'FORBIDDEN' ||
        code === 'APPLICATION_CLOSED' ||
        code === 'VALIDATION_ERROR'
      ) {
        if (attempt && fieldErrors?.jobPosting) attempt.needsJobVersion = true;
        await refreshApplication();
      }
    },
  });

  // A new mutation observer has no history after navigating back. Read the
  // latest attempt for this application, including its eventual result/error.
  const latest = useMutationState<
    MutationState<typeof run.data, Error, void, typeof run.context>
  >({
    filters: mutation,
  }).at(-1);
  const pending = latest?.status === 'pending';
  const declined =
    latest?.error instanceof AiConsentDeclinedError ? latest.error : null;
  const failure = jobError(
    latest?.error,
    '분석 요청을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.',
  );
  const exceeded = failure.code === 'AI_QUOTA_EXCEEDED';
  const startedAt =
    latest?.data?.startedAt ?? (exceeded ? latest?.submittedAt : undefined);
  const quota = useCurrentQuota(
    exceeded ? 0 : latest?.data?.runJobGapAnalysis.remainingAiQuota,
    failure.quotaResetAt ??
      (startedAt === undefined ? undefined : nextKstMidnight(startedAt)),
  );

  const readError = jobError(query.error, '');
  if (
    readError.code === 'UNAUTHENTICATED' ||
    failure.code === 'UNAUTHENTICATED'
  )
    return (
      <ErrorState
        title="로그인이 필요합니다."
        description="다시 로그인한 뒤 지원함에서 분석 결과를 열어 주세요."
      />
    );
  if (readError.code === 'FORBIDDEN' || failure.code === 'FORBIDDEN')
    return <JobForbidden />;
  if (readError.code === 'NOT_FOUND' || failure.code === 'NOT_FOUND')
    return (
      <ErrorState
        title="지원 건 또는 공고를 찾을 수 없습니다."
        actions={
          <Link href="/applications" className="text-label underline">
            지원함으로 돌아가기
          </Link>
        }
      />
    );
  if (query.isPending)
    return <Spinner label="공고와 경험을 불러오고 있어요." />;
  if (!query.data)
    return (
      <ErrorState
        title="분석 정보를 불러오지 못했습니다."
        actions={
          <Button onClick={() => void query.refetch()}>다시 불러오기</Button>
        }
      />
    );

  const { application, experiences } = query.data;
  const job = application.jobPosting;
  const titles = new Map(experiences.map((row) => [row.id, row.title]));
  const confirmedVersion = latest?.context?.confirmedJobVersion;
  const unresolvedJobError =
    !!failure.fieldErrors?.jobPosting &&
    (confirmedVersion === undefined ||
      typeof job.updatedAt !== 'string' ||
      !(Date.parse(job.updatedAt) > confirmedVersion));
  // The server rejects experiences only when none remain. A successful
  // refresh with at least one experience supersedes that specific error.
  const experienceAdded =
    !!failure.fieldErrors?.experiences &&
    !query.isRefetchError &&
    titles.size > 0;
  const closed =
    application.isClosed ||
    (query.isRefetchError && failure.code === 'APPLICATION_CLOSED');
  const selection = closed
    ? null
    : coverLetterSelection(application.id, selected, titles);
  const base = '/applications/' + encodeURIComponent(appId);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <Link
        href={base}
        className="text-label text-brand-subtle-foreground underline underline-offset-4"
      >
        지원 상세로 돌아가기
      </Link>
      {query.isRefetchError && (
        <InlineFeedback
          variant="warning"
          title="최신 정보를 불러오지 못해 마지막으로 확인한 내용을 표시합니다."
          actions={
            <Button onClick={() => void query.refetch()}>다시 불러오기</Button>
          }
        />
      )}
      {selection && (
        <Selection
          key={selection.href}
          ref={selectionRef}
          titles={selection.titles}
          href={
            pendingCoverLetters || query.isRefetchError || pending
              ? undefined
              : selection.href
          }
          clear={() => setSelected([])}
        />
      )}
      <GapResult
        jobLabel={job.companyName + ' · ' + job.positionTitle}
        analysis={result ?? null}
        analyzedAt={analysisTime(result?.analyzedAt)}
        analysisKey={String(result?.analyzedAt ?? '')}
        isStale={result?.isStale ?? false}
        closed={closed}
        hasExperiences={titles.size > 0}
        missingRequirements={
          unresolvedJobError ||
          [
            job.requiredSkills,
            job.mainTasks,
            job.qualifications,
            job.preferredQualifications,
          ].every((list) => list.length === 0)
        }
        experienceTitles={titles}
        remainingAiQuota={quota}
        pending={pending}
        manual={declined?.wantsManual}
        error={
          // The latest application status supersedes a previous closure error.
          latest?.status === 'error' &&
          !exceeded &&
          !declined &&
          !experienceAdded &&
          failure.code !== 'APPLICATION_CLOSED' &&
          !failure.fieldErrors?.jobPosting
            ? (failure.fieldErrors?.experiences ?? failure.message)
            : undefined
        }
        onRun={() => {
          if (
            cache.isMutating(mutation) ||
            closed ||
            !titles.size ||
            quota === 0
          )
            return;
          run.mutate();
        }}
        onAddExperience={() =>
          router.push(
            '/experiences/new?' +
              new URLSearchParams({ returnTo: base + '/gap-analysis' }),
          )
        }
        onEditPosting={() => router.push(base + '/job')}
        onChoose={setSelected}
      />
    </div>
  );
}

function Selection({
  ref,
  titles,
  href,
  clear,
}: {
  ref: React.Ref<HTMLElement>;
  titles: string[];
  href?: string;
  clear: () => void;
}) {
  const [notice, setNotice] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(titles.join('\n'));
      setNotice('경험 제목을 복사했습니다.');
    } catch {
      setNotice('아래 경험 제목을 직접 복사해 주세요.');
    }
  }
  return (
    <section
      tabIndex={-1}
      ref={ref}
      aria-label="선택한 경험"
      className="rounded-panel border border-line bg-surface-default p-5"
    >
      <h2 className="text-heading-3">자소서에 쓸 경험 {titles.length}개</h2>
      <p className="mt-1 text-body-small text-content-secondary">
        {href
          ? '자소서 문항에서 확인하면 기존 내용과 출처를 유지하고 새 경험만 추가합니다.'
          : '선택한 경험은 이 화면에서만 유지됩니다. 자소서에 활용할 제목을 복사해 두세요.'}
      </p>
      <ul className="my-3 list-inside list-disc text-body-small [overflow-wrap:anywhere]">
        {titles.map((title, i) => (
          <li key={i}>{title}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        {href && (
          <Link
            href={href}
            prefetch={false}
            className="inline-flex min-h-control-hit items-center rounded-card bg-action-primary px-4 text-label text-action-foreground hover:bg-action-primary-hover"
          >
            자소서에서 경험 확인
          </Link>
        )}
        <Button variant="secondary" onClick={() => void copy()}>
          경험 제목 복사
        </Button>
        <Button variant="secondary" onClick={clear}>
          선택 해제
        </Button>
      </div>
      {notice && (
        <p className="mt-2 text-label" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}
