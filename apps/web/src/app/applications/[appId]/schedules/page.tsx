import type { Metadata } from 'next';
import { Suspense } from 'react';
import { MemberShell } from '@/components/layout/member-shell';
import { ApplicationDetailLoading } from '@/features/application/application-detail-states';
import { ApplicationRoute } from '@/features/application/application-route';

export const metadata: Metadata = { title: '전형 일정 · Zest' };

type Params = Promise<{ appId: string }>;

async function Content({ params }: { params: Params }) {
  const { appId } = await params;
  return <ApplicationRoute applicationId={appId} view="schedules" />;
}

export default function Page({ params }: { params: Params }) {
  return (
    // 화면이 상단 위치 표시와 여백을 직접 그리므로 셸의 여백을 없앤다.
    <MemberShell
      activeItemId="applications"
      contentClassName="px-0 pt-0 pb-0 md:px-0"
    >
      <Suspense fallback={<ApplicationDetailLoading />}>
        <Content params={params} />
      </Suspense>
    </MemberShell>
  );
}
