import { Suspense } from 'react';
import type { Metadata } from 'next';
import { MemberShell } from '@/components/layout/member-shell';
import { Breadcrumb } from '@/components/layout/breadcrumb';
import { JobDetail } from './job-detail';
import { JobAccess } from '../../new/job-access';
import { JobDetailSkeleton } from './job-detail-skeleton';

export const metadata: Metadata = { title: '공고 상세 · Zest' };

async function Content({ params }: { params: Promise<{ appId: string }> }) {
  const { appId } = await params;
  return <JobDetail key={appId} appId={appId} />;
}

export default function Page({
  params,
}: {
  params: Promise<{ appId: string }>;
}) {
  return (
    <MemberShell
      activeItemId="applications"
      breadcrumb={
        <Breadcrumb
          ancestors={[{ label: '지원함', href: '/applications' }]}
          current="공고 상세"
        />
      }
    >
      <JobAccess pending={<JobDetailSkeleton />}>
        <Suspense fallback={<JobDetailSkeleton />}>
          <Content params={params} />
        </Suspense>
      </JobAccess>
    </MemberShell>
  );
}
