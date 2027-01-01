import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Breadcrumb } from '@/components/layout/breadcrumb';
import { MemberShell } from '@/components/layout/member-shell';
import { Spinner } from '@/components/ui/spinner';
import { JobAccess } from '../../new/job-access';
import { GapScreen } from './gap-screen';

export const metadata: Metadata = { title: '역량 갭 분석 · Zest' };

type Props = { params: Promise<{ appId: string }> };

async function Content({ params }: Props) {
  const { appId } = await params;
  // Remove pendingCoverLetters when CL can accept and confirm experienceIds.
  return <GapScreen key={appId} appId={appId} pendingCoverLetters />;
}

export default function Page({ params }: Props) {
  const pending = <Spinner label="역량 갭 분석을 불러오고 있어요." />;
  return (
    <MemberShell
      activeItemId="applications"
      contentClassName="bg-surface-page"
      breadcrumb={
        <Breadcrumb
          ancestors={[{ label: '지원함', href: '/applications' }]}
          current="역량 갭 분석"
        />
      }
    >
      <JobAccess pending={pending}>
        <Suspense fallback={pending}>
          <Content params={params} />
        </Suspense>
      </JobAccess>
    </MemberShell>
  );
}
