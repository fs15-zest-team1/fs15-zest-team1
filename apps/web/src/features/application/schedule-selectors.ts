import { toKstDateKey } from './date';
import type { ScheduleData } from './types';

// 팀 답변 전(OPEN-15) 협의안이다. 확정되면 이 값을 바꾼다.
export const UPCOMING_SCHEDULE_LIMIT = 3;
export const UPCOMING_EXCLUDES_CLOSED = true;

export const RECENT_PAST_SCHEDULE_LIMIT = 3;

export type DatedSchedule = ScheduleData & { at: string; dateKey: string };

/** 일시가 확정된 일정을 시각 순으로 반환한다. */
export function toDatedSchedules(
  schedules: readonly ScheduleData[],
): DatedSchedule[] {
  return schedules
    .flatMap((schedule) => {
      if (!schedule.scheduledAt) return [];
      const at = schedule.scheduledAt as string;
      return [{ ...schedule, at, dateKey: toKstDateKey(at) }];
    })
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

export function selectUpcoming(
  dated: readonly DatedSchedule[],
  todayKey: string,
): DatedSchedule[] {
  return dated
    .filter(
      (schedule) =>
        schedule.dateKey >= todayKey &&
        !schedule.isCompleted &&
        !(UPCOMING_EXCLUDES_CLOSED && schedule.isClosed),
    )
    .slice(0, UPCOMING_SCHEDULE_LIMIT);
}

/** 최근에 지난 일정부터 반환한다. */
export function selectRecentPast(
  dated: readonly DatedSchedule[],
  todayKey: string,
): DatedSchedule[] {
  return dated
    .filter((schedule) => schedule.dateKey < todayKey)
    .reverse()
    .slice(0, RECENT_PAST_SCHEDULE_LIMIT);
}

export function selectUndecided(
  schedules: readonly ScheduleData[],
): ScheduleData[] {
  return schedules.filter(
    (schedule) => !schedule.scheduledAt && !schedule.isCompleted,
  );
}

export function formatDDay(dDay: number): string {
  if (dDay === 0) return 'D-DAY';
  return dDay > 0 ? `D-${dDay}` : `D+${-dDay}`;
}
