import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Breadcrumb } from '@/components/layout/breadcrumb';
import { MemberShell } from '@/components/layout/member-shell';
import { Preview } from './preview';

export default function Page() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return (
    <MemberShell
      activeItemId="applications"
      contentClassName="bg-surface-page"
      breadcrumb={
        <Breadcrumb
          ancestors={[{ label: '지원함', href: '/applications' }]}
          current="역량 갭 분석 · 예시"
        />
      }
    >
      <Suspense fallback={null}>
        <Preview />
      </Suspense>
    </MemberShell>
  );
}
