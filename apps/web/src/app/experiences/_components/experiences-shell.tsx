'use client';

import {
  BriefcaseBusiness,
  CalendarDays,
  Inbox,
  MessageCircle,
  Star,
} from 'lucide-react';
import { usePathname, useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { Breadcrumb } from '@/components/layout/breadcrumb';
import { MemberSidebar } from '@/components/layout/member-sidebar';
import { SidebarAccount } from '@/components/layout/sidebar-account';
import { parseMethod } from '../_lib/preview';
import { useExperienceStore } from '../_lib/store';

const MEMBER_ITEMS = [
  {
    id: 'jobs',
    label: '채용 공고',
    href: '/jobs',
    icon: <BriefcaseBusiness />,
  },
  {
    id: 'experiences',
    label: '내 경험',
    href: '/experiences',
    icon: <Star />,
  },
  {
    id: 'applications',
    label: '지원함',
    href: '/applications',
    icon: <Inbox />,
  },
  {
    id: 'calendar',
    label: '내 일정',
    href: '/calendar',
    icon: <CalendarDays />,
  },
  {
    id: 'interviews',
    label: '모의 면접',
    href: '/interviews',
    icon: <MessageCircle />,
  },
];

export function ExperiencesShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { getExperience } = useExperienceStore();

  let breadcrumb: ReactNode;
  if (pathname === '/experiences/new') {
    const method = parseMethod(searchParams.get('method'));
    const reviewing = searchParams.get('review') === '1';
    const current =
      method === 'interview' && !reviewing
        ? 'AI STAR 인터뷰'
        : method === 'github' && !reviewing
          ? 'GitHub 경험 추출'
          : '경험 등록';
    breadcrumb = (
      <Breadcrumb
        ancestors={[{ label: '내 경험', href: '/experiences' }]}
        current={current}
      />
    );
  } else if (pathname.endsWith('/edit')) {
    const id = pathname.split('/')[2] ?? '';
    breadcrumb = (
      <Breadcrumb
        ancestors={[{ label: '내 경험', href: '/experiences' }]}
        current={getExperience(id)?.title ?? '경험 상세'}
      />
    );
  }

  return (
    <AppShell
      variant="member"
      sidebar={
        <MemberSidebar
          brandHref="/experiences"
          items={MEMBER_ITEMS}
          activeItemId="experiences"
          account={
            <SidebarAccount type="button" name="서지안" caption="내 계정" />
          }
        />
      }
      breadcrumb={breadcrumb}
    >
      {children}
    </AppShell>
  );
}
