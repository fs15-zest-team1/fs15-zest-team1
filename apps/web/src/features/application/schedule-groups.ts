import { toKstDateKey } from './date';
import type { ApplicationScheduleData } from './detail-types';

export type DatedDetailSchedule = ApplicationScheduleData & {
  at: string;
  dateKey: string;
};

/** 일시가 확정된 일정을 이른 순으로 반환한다. */
export function toDatedDetailSchedules(
  schedules: readonly ApplicationScheduleData[],
): DatedDetailSchedule[] {
  return schedules
    .flatMap((schedule) => {
      if (!schedule.scheduledAt) return [];
      const at = schedule.scheduledAt as string;
      return [{ ...schedule, at, dateKey: toKstDateKey(at) }];
    })
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/** SCR-APP-003의 세 구역. 지난 일정은 최근 것부터. */
export function groupSchedules(
  schedules: readonly ApplicationScheduleData[],
  todayKey: string,
) {
  const dated = toDatedDetailSchedules(schedules);
  return {
    upcoming: dated.filter((schedule) => schedule.dateKey >= todayKey),
    undecided: schedules.filter((schedule) => !schedule.scheduledAt),
    past: dated.filter((schedule) => schedule.dateKey < todayKey).reverse(),
  };
}
