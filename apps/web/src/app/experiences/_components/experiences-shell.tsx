'use client';

import {
  BriefcaseBusiness,
  CalendarDays,
  Inbox,
  MessageCircle,
  Star,
} from 'lucide-react';
import { Suspense, type ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { MemberSidebar } from '@/components/layout/member-sidebar';
import { SidebarAccount } from '@/components/layout/sidebar-account';
import { ExperiencesBreadcrumb } from './experiences-breadcrumb';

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
      breadcrumb={
        <Suspense fallback={null}>
          <ExperiencesBreadcrumb />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}
