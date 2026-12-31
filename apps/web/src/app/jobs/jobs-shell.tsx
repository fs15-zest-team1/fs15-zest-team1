'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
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

function useSearchFields() {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  return { text, setText, query, setQuery, category, setCategory };
}

const JobSearchContext = createContext<ReturnType<
  typeof useSearchFields
> | null>(null);

export function useJobSearch() {
  const search = useContext(JobSearchContext);
  if (!search) throw new Error('공고 검색은 JobsShell 안에서 사용해 주세요.');
  return search;
}

// 회원 확인 후 레이아웃이 교체돼도 입력 중인 문구와 적용된 검색 조건을 유지한다.
export function JobsShell({ children }: { children: ReactNode }) {
  const search = useSearchFields();
  return (
    <JobSearchContext value={search}>
      <ViewerShell>{children}</ViewerShell>
    </JobSearchContext>
  );
}

function ViewerShell({ children }: { children: ReactNode }) {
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
