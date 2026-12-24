import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Button } from '@/components/ui/button';
import { CalendarScreen } from '@/features/application/calendar-screen';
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
    <CalendarScreen>
      <Suspense fallback={null}>
        <Example searchParams={searchParams} />
      </Suspense>
    </CalendarScreen>
  );
}
