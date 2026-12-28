'use client';

import { Suspense, type ReactNode } from 'react';
import { MemberShell } from '@/components/layout/member-shell';
import { ExperiencesBreadcrumb } from './experiences-breadcrumb';

export function ExperiencesShell({ children }: { children: ReactNode }) {
  return (
    <MemberShell
      activeItemId="experiences"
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
