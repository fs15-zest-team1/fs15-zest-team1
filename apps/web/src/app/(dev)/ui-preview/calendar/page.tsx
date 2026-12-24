import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Button } from '@/components/ui/button';
import {
  CalendarError,
  CalendarLoading,
} from '@/features/application/calendar-states';
import { CalendarView } from '@/features/application/calendar-view';
import { MOCK_TODAY } from '@/features/application/mock-data';
import { MOCK_SCHEDULES } from '@/features/application/schedule-mock-data';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Example({ searchParams }: { searchParams: SearchParams }) {
  const { state } = await searchParams;

  if (state === 'loading') return <CalendarLoading />;
  if (state === 'error') {
    return (
      <CalendarError action={<Button variant="secondary">다시 시도</Button>} />
    );
  }
  return (
    <CalendarView
      schedules={state === 'empty' ? [] : MOCK_SCHEDULES}
      today={MOCK_TODAY}
    />
  );
}

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  if (process.env.NODE_ENV !== 'development') notFound();

  return (
    <main className="min-h-dvh bg-surface-default p-10">
      <h1 className="sr-only">내 일정 부품 확인</h1>
      <Suspense fallback={null}>
        <Example searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
