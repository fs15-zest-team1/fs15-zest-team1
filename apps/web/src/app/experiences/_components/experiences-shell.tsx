'use client';

import { Suspense, type ReactNode } from 'react';
import { MemberShell } from '@/components/layout/member-shell';
import { SidebarAccount } from '@/components/layout/sidebar-account';
import { ExperiencesBreadcrumb } from './experiences-breadcrumb';

export function ExperiencesShell({ children }: { children: ReactNode }) {
  return (
    <MemberShell
      activeItemId="experiences"
      account={<SidebarAccount name="서지안" caption="내 계정" />}
      breadcrumb={
        <Suspense fallback={null}>
          <ExperiencesBreadcrumb />
        </Suspense>
      }
    >
      {children}
    </MemberShell>
  );
}
