import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Button } from '@/components/ui/button';
import { ApplicationBoard } from '@/features/application/application-board';
import {
  ApplicationBoardEmpty,
  ApplicationBoardError,
  ApplicationBoardLoading,
} from '@/features/application/application-board-states';
import {
  MOCK_APPLICATIONS,
  MOCK_TODAY,
} from '@/features/application/mock-data';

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
    <ApplicationBoard applications={MOCK_APPLICATIONS} today={MOCK_TODAY} />
  );
}

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  if (process.env.NODE_ENV !== 'development') notFound();

  return (
    <main className="min-h-dvh bg-surface-default p-10">
      <h1 className="sr-only">지원함 부품 확인</h1>
      <Suspense fallback={null}>
        <Example searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
