import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Button } from '@/components/ui/button';
import {
  ApplicationBoardEmpty,
  ApplicationBoardError,
  ApplicationBoardLoading,
} from '@/features/application/application-board-states';
import { ApplicationsScreen } from '@/features/application/applications-screen';
import {
  MOCK_APPLICATIONS,
  MOCK_TODAY,
} from '@/features/application/mock-data';
import { PreviewOverview } from './preview-overview';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Example({ searchParams }: { searchParams: SearchParams }) {
  const { state } = await searchParams;

  if (state === 'loading') return <ApplicationBoardLoading />;
  if (state === 'empty') return <ApplicationBoardEmpty />;
  if (state === 'error') {
    return (
      <ApplicationBoardError
        action={<Button variant="secondary">다시 시도</Button>}
      />
    );
  }
  return (
    <PreviewOverview
      applications={MOCK_APPLICATIONS}
      today={MOCK_TODAY}
      initialView={state === 'list' ? 'list' : 'board'}
    />
  );
}

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  if (process.env.NODE_ENV !== 'development') notFound();

  return (
    <ApplicationsScreen>
      <Suspense fallback={null}>
        <Example searchParams={searchParams} />
      </Suspense>
    </ApplicationsScreen>
  );
}
