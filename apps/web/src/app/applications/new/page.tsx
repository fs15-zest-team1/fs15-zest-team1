import { notFound } from 'next/navigation';
import { MemberShell } from '@/components/layout/member-shell';
import { Breadcrumb } from '@/components/layout/breadcrumb';
import { JobRegistration } from './job-registration';

export default function Page() {
  // USER 가드와 실제 저장 API가 연결되기 전까지 개발 화면만 노출한다.
  if (process.env.NODE_ENV !== 'development') notFound();
  return (
    <div className="max-md:[&>div>aside]:hidden">
      <MemberShell
        activeItemId="applications"
        breadcrumb={
          <Breadcrumb
            ancestors={[{ label: '지원함', href: '/applications' }]}
            current="공고 등록"
          />
        }
      >
        <JobRegistration />
      </MemberShell>
    </div>
  );
}
