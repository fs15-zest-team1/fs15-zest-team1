import type { Metadata } from 'next';
import { Suspense } from 'react';
import { MemberShell } from '@/components/layout/member-shell';
import {
  CoverLetterLoading,
  CoverLetterRoute,
} from '@/features/cover-letter/cover-letter-route';

export const metadata: Metadata = { title: '자기소개서 작성 · Zest' };

type Params = Promise<{ appId: string; clId: string }>;

async function Content({ params }: { params: Params }) {
  const { appId, clId } = await params;
  return <CoverLetterRoute applicationId={appId} coverLetterId={clId} />;
}

export default function Page({ params }: { params: Params }) {
  return (
    // 화면이 상단 위치 표시와 여백을 직접 그리므로 셸의 여백을 없앤다.
    <MemberShell
      activeItemId="applications"
      contentClassName="px-0 pt-0 pb-0 md:px-0"
    >
      <Suspense fallback={<CoverLetterLoading />}>
        <Content params={params} />
      </Suspense>
    </MemberShell>
  );
}
