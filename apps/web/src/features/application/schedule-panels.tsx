import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import {
  daysBetween,
  formatKstMonthDay,
  formatKstTime,
  weekdayOf,
} from './date';
import { countLabel } from './month-grid';
import { ScheduleExportDialog } from './schedule-export-dialog';
import { type DatedSchedule, formatDDay } from './schedule-selectors';
import type { ExpiringCertification, ScheduleData } from './types';

const linkClasses = 'inline-block rounded-tight text-caption underline';

export function UpcomingSchedules({
  schedules,
  todayKey,
  selectedId,
  onSelect,
}: {
  schedules: readonly DatedSchedule[];
  todayKey: string;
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
                <span className="text-caption text-growth-foreground">
                  {formatDDay(daysBetween(todayKey, schedule.dateKey))}
                </span>
              </button>
              {selected && (
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <Link
                    href={`/applications/${schedule.applicationId}`}
                    className={linkClasses}
                  >
                    선택 일정의 지원 건 열기
                  </Link>
                  <ScheduleExportDialog
                    schedule={{ ...schedule, scheduledAt: schedule.at }}
                    trigger={
                      <button
                        type="button"
                        aria-label={`${schedule.title} 일정 내보내기`}
                        className={cn(linkClasses, 'cursor-pointer')}
                      >
                        일정 내보내기
                      </button>
                    }
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function ExpiringCertifications({
  certifications,
  todayKey,
  errorAction,
}: {
  certifications: readonly ExpiringCertification[];
  todayKey: string;
  errorAction?: ReactNode;
}) {
  // 만료 임박 스펙이 없으면 전형 일정만 보여 준다.
  if (certifications.length === 0 && !errorAction) return null;

  return (
    <section
      aria-labelledby="expiring-certifications"
      className="space-y-2 border-t border-line pt-3"
    >
      <h2 id="expiring-certifications" className="text-emphasis">
        만료 예정 스펙
      </h2>
      {errorAction && (
        <div className="space-y-2">
          <p className="text-body-small text-content-secondary">
            만료 예정 스펙을 불러오지 못했어요.
          </p>
          {errorAction}
        </div>
      )}
      <ul className="space-y-2">
        {certifications.map((item) => (
          <li
            key={item.id}
            className="flex flex-col items-start gap-0.5 rounded-card bg-surface-page p-3"
          >
            <span className="text-label break-words">{item.name}</span>
            <span className="text-caption">
              {item.dateKey.slice(5).replace('-', '.')} (
              {weekdayOf(item.dateKey)}) 만료
            </span>
            <span className="text-caption text-growth-foreground">
              {formatDDay(daysBetween(todayKey, item.dateKey))}
            </span>
            <Link href="/experiences?tab=specs" className={linkClasses}>
              내 스펙 보기
            </Link>
          </li>
        ))}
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
  certifications = [],
}: {
  dateKey: string;
  schedules: readonly DatedSchedule[];
  certifications?: readonly ExpiringCertification[];
}) {
  const [, month, day] = dateKey.split('-').map(Number);

  return (
    <section
      aria-labelledby="day-schedules"
      className="space-y-2 rounded-card border border-line p-3"
    >
      <h2 id="day-schedules" className="text-label">
        {month}월 {day}일 {weekdayOf(dateKey)}요일 ·{' '}
        {countLabel(schedules.length, certifications.length)}
      </h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {schedules.map((schedule) => (
          <li key={schedule.id}>
            <div className="rounded-control border border-line px-3 py-2">
              <span className="block text-label">{schedule.companyName}</span>
              <span className="block text-caption text-content-secondary">
                {formatKstTime(schedule.at)} · {schedule.title}
              </span>
            </div>
          </li>
        ))}
        {certifications.map((item) => (
          <li key={item.id}>
            <div className="rounded-control border border-line px-3 py-2">
              <span className="block text-label break-words">{item.name}</span>
              <span className="block text-caption text-content-secondary">
                스펙 만료
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
