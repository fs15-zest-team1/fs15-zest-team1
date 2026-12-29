'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { JobViewer } from './job-operations';

export function JobAccess({
  children,
  pending,
}: {
  children: ReactNode;
  pending?: ReactNode;
}) {
  const viewer = useQuery({
    queryKey: queryKeys.jobViewer,
    queryFn: ({ signal }) =>
      graphqlClient.request({ document: JobViewer, signal }),
    retry: false,
  });
  if (viewer.isPending)
    return pending ?? <p role="status">계정 권한을 확인하고 있어요.</p>;
  if (!viewer.data)
    return (
      <InlineFeedback
        variant="error"
        title="계정 권한을 확인하지 못했어요."
        actions={
          <Button onClick={() => void viewer.refetch()}>다시 시도</Button>
        }
      />
    );
  // The admin home is not available yet. Keep the account menu accessible.
  if (viewer.data.me.role !== 'USER')
    return (
      <InlineFeedback
        variant="error"
        title="개인 회원만 공고를 관리할 수 있어요."
        description="관리자 계정으로는 이용할 수 없어요. 계정 메뉴에서 로그아웃한 뒤 개인 계정으로 로그인해 주세요."
      />
    );
  return children;
}

export function JobForbidden() {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setTimeout(
      () => router.replace('/applications'),
      1800,
    );
    return () => window.clearTimeout(timer);
  }, [router]);
  return (
    <InlineFeedback
      variant="error"
      title="이 공고에 접근할 권한이 없어요."
      description="지원함으로 이동합니다."
    />
  );
}
