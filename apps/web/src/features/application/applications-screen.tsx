import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { MemberShell } from '@/components/layout/member-shell';
import { PageHeader } from '@/components/layout/page-header';
import { ButtonLink } from '@/components/ui/button-link';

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
            <ButtonLink href="/applications/new" leadingIcon={<Plus />}>
              공고 등록
            </ButtonLink>
          }
        />
        {children}
      </div>
    </MemberShell>
  );
}
