'use client';

import { createContext, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/app-shell';
import { MemberShell } from '@/components/layout/member-shell';
import { PublicHeader } from '@/components/layout/public-header';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { Button } from '@/components/ui/button';
import { getAccessToken, useSessionStatus } from '@/lib/session';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { JobViewer } from '../applications/new/job-operations';

export const CanImportJob = createContext(false);

export function JobsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const status = useSessionStatus();
  const [failed, setFailed] = useState(false);
  function checkSession() {
    setFailed(false);
    getAccessToken().catch(() => setFailed(true));
  }
  useEffect(() => {
    if (status === 'unknown') getAccessToken().catch(() => setFailed(true));
  }, [status]);
  const viewer = useQuery({
    queryKey: queryKeys.jobViewer,
    enabled: status === 'member',
    retry: false,
    queryFn: ({ signal }) =>
      graphqlClient.request({ document: JobViewer, signal }),
  });
  if (status === 'member' && viewer.data?.me.role === 'USER')
    return (
      <MemberShell activeItemId="jobs">
        <CanImportJob value={true}>{children}</CanImportJob>
      </MemberShell>
    );

  const pending =
    (status === 'unknown' && !failed) ||
    (status === 'member' && viewer.isPending);
  const error =
    (status === 'unknown' && failed) || (status === 'member' && viewer.isError);
  const header = (
    <PublicHeader
      brandHref="/"
      activeItemId="jobs"
      items={[{ id: 'jobs', label: '채용 공고', href: '/jobs' }]}
      auth={
        status === 'guest'
          ? {
              status: 'guest',
              action: (
                <Link
                  className="text-label text-action-primary hover:underline"
                  href={'/login?' + new URLSearchParams({ returnTo: pathname })}
                >
                  로그인
                </Link>
              ),
            }
          : pending || error
            ? { status: 'pending' }
            : {
                status: 'authenticated',
                action: <span className="text-label">관리자</span>,
              }
      }
    />
  );
  return (
    <AppShell variant="public" header={header}>
      {error && (
        <InlineFeedback
          variant="warning"
          title="계정 상태를 확인하지 못해 공개 정보만 표시합니다."
          actions={
            <Button
              variant="secondary"
              onClick={() =>
                status === 'unknown' ? checkSession() : void viewer.refetch()
              }
            >
              다시 확인
            </Button>
          }
        />
      )}
      {children}
    </AppShell>
  );
}
