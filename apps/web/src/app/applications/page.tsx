import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ApplicationList } from '@/features/application/application-list';
import { ApplicationBoardLoading } from '@/features/application/application-board-states';
import { ApplicationsScreen } from '@/features/application/applications-screen';

export const metadata: Metadata = { title: '지원함 · Zest' };

export default function Page() {
  return (
    <ApplicationsScreen>
      <Suspense fallback={<ApplicationBoardLoading />}>
        <ApplicationList />
      </Suspense>
    </ApplicationsScreen>
  );
}
