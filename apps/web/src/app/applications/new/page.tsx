import type { Metadata } from 'next';
import { MemberShell } from '@/components/layout/member-shell';
import { Breadcrumb } from '@/components/layout/breadcrumb';
import { JobRegistration } from './job-registration';
import { JobAccess } from './job-access';

export const metadata: Metadata = { title: '공고 등록 · Zest' };

export default function Page() {
  return (
    <MemberShell
      activeItemId="applications"
      breadcrumb={
        <Breadcrumb
          ancestors={[{ label: '지원함', href: '/applications' }]}
          current="공고 등록"
        />
      }
    >
      <JobAccess>
        <JobRegistration />
      </JobAccess>
    </MemberShell>
  );
}
