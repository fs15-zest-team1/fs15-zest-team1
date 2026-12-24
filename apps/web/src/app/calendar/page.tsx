import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CalendarSchedules } from '@/features/application/calendar-schedules';
import { CalendarScreen } from '@/features/application/calendar-screen';
import { CalendarLoading } from '@/features/application/calendar-states';

export const metadata: Metadata = { title: '내 일정 · Zest' };

export default function Page() {
  return (
    <CalendarScreen>
      <Suspense fallback={<CalendarLoading />}>
        <CalendarSchedules />
      </Suspense>
    </CalendarScreen>
  );
}
