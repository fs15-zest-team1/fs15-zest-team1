'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { formatKstMonthDay, shiftMonth, toKstDateKey } from './date';
import { MonthGrid } from './month-grid';
import {
  DaySchedules,
  UndecidedSchedules,
  UpcomingSchedules,
} from './schedule-panels';
import {
  selectRecentPast,
  selectUndecided,
  selectUpcoming,
  toDatedSchedules,
} from './schedule-selectors';
import type { ScheduleData } from './types';

export type CalendarViewProps = {
  schedules: readonly ScheduleData[];
  /** 기준 시각 (ISO 8601). */
  today: string;
};

export function CalendarView({ schedules, today }: CalendarViewProps) {
  const todayKey = toKstDateKey(today);
  const dated = toDatedSchedules(schedules);
  const upcoming = selectUpcoming(dated, todayKey);
  const past = selectRecentPast(dated, todayKey);

  const [monthKey, setMonthKey] = useState(todayKey.slice(0, 7));
  const [pickedKey, setPickedKey] = useState<string>();
  const [pickedId, setPickedId] = useState<string>();

  // 날짜를 직접 고른 동안에는 다른 날짜의 일정을 대신 선택하지 않는다.
  const selected =
    upcoming.find((schedule) => schedule.id === pickedId) ??
    (pickedKey ? undefined : upcoming[0]);
  const selectedKey = pickedKey ?? selected?.dateKey;
  const pickedDay = dated.filter((schedule) => schedule.dateKey === pickedKey);
  const [year, month] = monthKey.split('-').map(Number);

  const moveMonth = (offset: number) => {
    setMonthKey((current) => shiftMonth(current, offset));
    setPickedKey(undefined);
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="min-w-0 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 aria-live="polite" className="text-heading-3">
            {year}년 {month}월
          </h2>
          <div className="flex">
            <Button
              variant="tertiary"
              size="compact"
              aria-label="이전 달"
              onClick={() => moveMonth(-1)}
            >
              이전
            </Button>
            <Button
              variant="tertiary"
              size="compact"
              aria-label="다음 달"
              onClick={() => moveMonth(1)}
            >
              다음
            </Button>
          </div>
        </div>
        <MonthGrid
          monthKey={monthKey}
          todayKey={todayKey}
          selectedKey={selectedKey}
          schedules={dated}
          onSelect={(dateKey) => {
            setPickedKey(dateKey);
            setPickedId(
              upcoming.find((schedule) => schedule.dateKey === dateKey)?.id,
            );
          }}
        />
        <p className="flex flex-wrap gap-x-3 text-caption text-content-secondary">
          {past.length > 0 && (
            <span>
              지난 일정{' '}
              {past
                .map(
                  (schedule) =>
                    `${formatKstMonthDay(schedule.at)} ${schedule.companyName} ${schedule.title}`,
                )
                .join(', ')}
            </span>
          )}
          <span>기준일 {formatKstMonthDay(today)}</span>
        </p>
        {pickedKey && pickedDay.length > 0 && (
          <DaySchedules dateKey={pickedKey} schedules={pickedDay} />
        )}
      </div>
      <div className="min-w-0 space-y-3">
        <UpcomingSchedules
          schedules={upcoming}
          todayKey={todayKey}
          selectedId={selected?.id}
          onSelect={(schedule) => {
            setPickedId(schedule.id);
            setPickedKey(undefined);
            setMonthKey(schedule.dateKey.slice(0, 7));
          }}
        />
        <UndecidedSchedules schedules={selectUndecided(schedules)} />
      </div>
    </div>
  );
}
