import { Plus } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { MemberShell } from '@/components/layout/member-shell';
import { PageHeader } from '@/components/layout/page-header';

/** 지원함(SCR-APP-001)의 화면 틀. 본문은 목록 상태에 따라 바뀐다. */
export function ApplicationsScreen({ children }: { children: ReactNode }) {
  return (
    <MemberShell activeItemId="applications">
      <div className="space-y-6">
        <PageHeader
          title="지원함"
          description="기업과 직무별로 지원 현황과 다음 일정을 확인하세요."
          descriptionSize="small"
          className="border-b border-line pb-5"
          actions={
            <Link
              href="/applications/new"
              className="inline-flex h-control items-center gap-2 rounded-control bg-action-primary px-4 text-label text-action-foreground hover:bg-action-primary-hover active:bg-action-primary-pressed"
            >
              <Plus aria-hidden="true" className="size-button-icon" />
              공고 등록
            </Link>
          }
        />
        {children}
      </div>
    </MemberShell>
  );
}
