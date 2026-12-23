import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Button } from '@/components/ui/button';
import {
  ApplicationDetailError,
  ApplicationDetailLoading,
  ApplicationNotFound,
} from '@/features/application/application-detail-states';
import { DetailPreview } from '@/features/application/detail-preview';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Example({ searchParams }: { searchParams: SearchParams }) {
  const { state } = await searchParams;

  if (state === 'loading') return <ApplicationDetailLoading />;
  if (state === 'error') {
    return (
      <ApplicationDetailError
        action={<Button variant="secondary">다시 시도</Button>}
      />
    );
  }
  if (state === 'notfound') return <ApplicationNotFound />;
  return (
    <DetailPreview
      view="schedules"
      state={typeof state === 'string' ? state : undefined}
    />
  );
}

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  if (process.env.NODE_ENV !== 'development') notFound();

  return (
    <main className="min-h-dvh bg-surface-default">
      <Suspense fallback={null}>
        <Example searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
