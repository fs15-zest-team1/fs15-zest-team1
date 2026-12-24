import type { ReactNode } from 'react';
import { MemberShell } from '@/components/layout/member-shell';
import { PageHeader } from '@/components/layout/page-header';

/** 내 일정(SCR-APP-005)의 화면 틀. 본문은 조회 상태에 따라 바뀐다. */
export function CalendarScreen({ children }: { children: ReactNode }) {
  return (
    <MemberShell activeItemId="calendar">
      <div className="space-y-6">
        <PageHeader
          title="내 일정"
          description="지원 건의 전형 일정과 임박한 날짜를 한곳에서 확인하세요."
          descriptionSize="small"
          className="border-b border-line pb-5"
        />
        {children}
      </div>
    </MemberShell>
  );
}
