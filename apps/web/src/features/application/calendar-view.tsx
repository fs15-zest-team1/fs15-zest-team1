'use client';

import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { formatKstMonthDay, shiftMonth, toKstDateKey } from './date';
import { MonthGrid } from './month-grid';
import {
  DaySchedules,
  ExpiringCertifications,
  UndecidedSchedules,
  UpcomingSchedules,
} from './schedule-panels';
import {
  selectRecentPast,
  selectUndecided,
  selectUpcoming,
  toDatedSchedules,
} from './schedule-selectors';
import type { ExpiringCertification, ScheduleData } from './types';

export type CalendarViewProps = {
  schedules: readonly ScheduleData[];
  /** 만료 30일 이내 스펙. 조회 전이거나 없으면 생략한다. */
  certifications?: readonly ExpiringCertification[];
  /** 스펙 조회에 실패했을 때 보여 줄 다시 시도 행동. */
  certificationsError?: ReactNode;
  /** 기준 시각 (ISO 8601). */
  today: string;
};

export function CalendarView({
  schedules,
  certifications = [],
  certificationsError,
  today,
}: CalendarViewProps) {
  const todayKey = toKstDateKey(today);
  // 캐시가 자정을 넘기면 어제 만료분이 남을 수 있어 화면의 오늘로 다시 거른다.
  const expiring = certifications.filter((item) => item.dateKey >= todayKey);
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
  const pickedCertifications = expiring.filter(
    (item) => item.dateKey === pickedKey,
  );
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
          schedules={[
            ...dated,
            ...expiring.map((item) => ({
              id: item.id,
              dateKey: item.dateKey,
              title: item.name,
              suffix: '만료',
              isCompleted: false,
            })),
          ]}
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
        {pickedKey && pickedDay.length + pickedCertifications.length > 0 && (
          <DaySchedules
            dateKey={pickedKey}
            schedules={pickedDay}
            certifications={pickedCertifications}
          />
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
        <ExpiringCertifications
          certifications={expiring}
          todayKey={todayKey}
          errorAction={certificationsError}
        />
        <UndecidedSchedules schedules={selectUndecided(schedules)} />
      </div>
    </div>
  );
}
