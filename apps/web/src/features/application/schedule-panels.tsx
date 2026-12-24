import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/cn';
import { formatKstMonthDay, formatKstTime, weekdayOf } from './date';
import { type DatedSchedule, formatDDay } from './schedule-selectors';
import type { ScheduleData } from './types';

const linkClasses =
  'inline-flex items-center gap-1 rounded-tight text-caption hover:underline';

export function UpcomingSchedules({
  schedules,
  selectedId,
  onSelect,
}: {
  schedules: readonly DatedSchedule[];
  selectedId?: string;
  onSelect: (schedule: DatedSchedule) => void;
}) {
  return (
    <section aria-labelledby="upcoming-schedules" className="space-y-2">
      <h2 id="upcoming-schedules" className="text-emphasis">
        다가오는 일정
      </h2>
      {schedules.length === 0 && (
        <p className="text-body-small text-content-secondary">
          다가오는 일정이 없어요.
        </p>
      )}
      <ul className="space-y-2">
        {schedules.map((schedule) => {
          const selected = schedule.id === selectedId;
          return (
            <li key={schedule.id} className="space-y-1">
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(schedule)}
                className={cn(
                  'flex w-full cursor-pointer flex-col items-start gap-0.5 rounded-card border p-3 text-left',
                  selected
                    ? 'border-line-strong bg-surface-default'
                    : 'border-transparent bg-surface-page',
                )}
              >
                <span className="text-label break-words">{schedule.title}</span>
                <span className="text-caption">
                  {formatKstMonthDay(schedule.at)} (
                  {weekdayOf(schedule.dateKey)}) {formatKstTime(schedule.at)}
                </span>
                <span className="text-caption text-content-secondary">
                  {schedule.companyName}
                </span>
                {schedule.dDay != null && (
                  <span className="text-caption text-growth-foreground">
                    {formatDDay(schedule.dDay)}
                  </span>
                )}
              </button>
              {selected && (
                <Link
                  href={`/applications/${schedule.applicationId}`}
                  className={linkClasses}
                >
                  선택 일정의 지원 건 열기
                  <ChevronRight aria-hidden="true" className="size-3.5" />
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function UndecidedSchedules({
  schedules,
}: {
  schedules: readonly ScheduleData[];
}) {
  return (
    <section
      aria-labelledby="undecided-schedules"
      className="space-y-2 border-t border-line pt-3"
    >
      <h2 id="undecided-schedules" className="text-emphasis">
        일시 미정
      </h2>
      {schedules.length === 0 && (
        <p className="text-body-small text-content-secondary">
          일시 미정 일정이 없어요.
        </p>
      )}
      <ul className="space-y-2">
        {schedules.map((schedule) => (
          <li
            key={schedule.id}
            className="flex flex-col items-start gap-0.5 rounded-card bg-surface-page p-3"
          >
            <span className="text-label break-words">{schedule.title}</span>
            <span className="text-caption text-content-secondary">
              {schedule.companyName} · 일시 미정
            </span>
            <Link
              href={`/applications/${schedule.applicationId}/schedules`}
              className={linkClasses}
            >
              지원 건 일정
              <ChevronRight aria-hidden="true" className="size-3.5" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function DaySchedules({
  dateKey,
  schedules,
}: {
  dateKey: string;
  schedules: readonly DatedSchedule[];
}) {
  const [, month, day] = dateKey.split('-').map(Number);

  return (
    <section
      aria-labelledby="day-schedules"
      className="space-y-2 rounded-card border border-line p-3"
    >
      <h2 id="day-schedules" className="text-label">
        {month}월 {day}일 {weekdayOf(dateKey)}요일 · 일정 {schedules.length}개
      </h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {schedules.map((schedule) => (
          <li key={schedule.id}>
            <Link
              href={`/applications/${schedule.applicationId}`}
              className="block rounded-control border border-line px-3 py-2 hover:bg-surface-page"
            >
              <span className="block text-label">{schedule.companyName}</span>
              <span className="block text-caption text-content-secondary">
                {formatKstTime(schedule.at)} · {schedule.title}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
