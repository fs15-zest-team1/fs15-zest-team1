'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Breadcrumb } from '@/components/layout/breadcrumb';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { useFragment as readFragment } from '@/gql/fragment-masking';
import { errorCode } from '@/lib/graphql-error';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { CoverLetterScreen } from './cover-letter-screen';
import {
  CreateCoverLetterMutation,
  DeleteCoverLetterMutation,
  UpdateCoverLetterMutation,
} from './mutations';
import { CoverLetterFieldsFragment, CoverLettersQuery } from './queries';

const linkClasses = 'text-label underline';

export function CoverLetterLoading() {
  return (
    <div role="status" className="px-4 py-6 md:px-content-gutter">
      <span className="sr-only">자기소개서를 불러오는 중</span>
      <div aria-hidden="true" className="space-y-4 motion-safe:animate-pulse">
        <div className="h-16 rounded-card bg-surface-muted" />
        <div className="h-96 rounded-card bg-surface-page" />
      </div>
    </div>
  );
}

export type CoverLetterRouteProps = {
  applicationId: string;
  /** 없으면 첫 문항을 보여 준다. */
  coverLetterId?: string;
};

export function CoverLetterRoute({
  applicationId,
  coverLetterId,
}: CoverLetterRouteProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [deletedId, setDeletedId] = useState<string>();
  const queryKey = queryKeys.coverLetters(applicationId);
  const { data, error, isPending, isFetching, refetch } = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      graphqlClient.request({
        document: CoverLettersQuery,
        variables: { applicationId },
        signal,
      }),
    // 다른 창에 다녀온 사이 문항이 지워져도 쓰던 본문이 화면에서 사라지지 않게 한다.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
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

  if (isPending) return <CoverLetterLoading />;
  if (!data) {
    const code = errorCode(error);
    return code === 'NOT_FOUND' || code === 'FORBIDDEN' ? (
      <EmptyState
        title="지원 건을 찾을 수 없어요"
        description="삭제됐거나 접근할 수 없는 지원 건이에요."
        actions={
          <Link href="/applications" className={linkClasses}>
            지원함으로 돌아가기
          </Link>
        }
      />
    ) : (
      <ErrorState
        title="자기소개서를 불러오지 못했어요"
        description="잠시 후 다시 시도해 주세요."
        actions={retry}
      />
    );
  }

  const { companyName, positionTitle } = data.application.jobPosting;
  const basePath = `/applications/${applicationId}/cover-letters`;
  const questions = data.coverLetters.map((item) =>
    readFragment(CoverLetterFieldsFragment, item),
  );
  const current = coverLetterId
    ? questions.find((question) => question.id === coverLetterId)
    : questions[0];

  if (coverLetterId && !current) {
    // 방금 지운 문항이면 첫 문항으로 옮겨 가는 중이다.
    if (coverLetterId === deletedId) return <CoverLetterLoading />;
    return (
      <EmptyState
        title="문항을 찾을 수 없어요"
        description="삭제됐거나 주소가 바뀐 문항이에요."
        actions={
          <Link href={basePath} className={linkClasses}>
            문항 목록으로 돌아가기
          </Link>
        }
      />
    );
  }

  const reload = () => queryClient.invalidateQueries({ queryKey });

  return (
    <div className="min-w-0">
      {/* 시안 모양(지원함 > 회사)을 유지하면서 회사 이름에 상세 링크를 둔다. */}
      <Breadcrumb
        ancestors={[
          { label: '지원함', href: '/applications' },
          { label: companyName, href: `/applications/${applicationId}` },
        ]}
        current=""
        className="[&_li:last-child]:hidden [&_li:nth-last-child(2)>a]:text-content-primary [&_li:nth-last-child(2)>svg]:hidden"
      />
      <CoverLetterScreen
        // 문항마다 쓰던 내용을 따로 관리한다.
        key={current?.id ?? 'empty'}
        basePath={basePath}
        subtitle={`${companyName} · ${positionTitle}`}
        closed={data.application.isClosed}
        questions={questions}
        current={current}
        notice={
          error && (
            <InlineFeedback
              variant="error"
              title="최신 내용을 불러오지 못했어요."
              description="지금 보이는 내용은 이전 상태일 수 있어요."
              actions={retry}
            />
          )
        }
        onSave={async (id, input) => {
          const { updateCoverLetter } = await graphqlClient.request(
            UpdateCoverLetterMutation,
            { id, input },
          );
          queryClient.setQueryData<typeof data>(
            queryKey,
            (old) =>
              old && {
                ...old,
                coverLetters: old.coverLetters.map((item) =>
                  item.id === id ? updateCoverLetter : item,
                ),
              },
          );
        }}
        onAdd={async (input, stay) => {
          const { createCoverLetter } = await graphqlClient.request(
            CreateCoverLetterMutation,
            { applicationId, input },
          );
          await reload();
          if (!stay) router.push(`${basePath}/${createCoverLetter.id}`);
        }}
        onEdit={async (id, input) => {
          await graphqlClient.request(UpdateCoverLetterMutation, { id, input });
          await reload();
        }}
        onDelete={async (id) => {
          await graphqlClient.request(DeleteCoverLetterMutation, { id });
          setDeletedId(id);
          await reload();
          router.replace(basePath);
        }}
      />
    </div>
  );
}
