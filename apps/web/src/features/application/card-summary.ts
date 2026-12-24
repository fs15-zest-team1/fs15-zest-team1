import { formatKstMonthDay, toKstDateKey } from './date';
import { APPLICATION_STATUS_LABEL, isClosedStatus } from './status';
import type { ApplicationCardData } from './types';

export type CardSummary = {
  kind: 'schedule' | 'accepted' | 'closed';
  text: string;
};

/**
 * 카드 하단 한 줄. 종료면 결과와 종료일, 아니면 오늘(KST) 이후의 가장 가까운
 * 미완료 일정, 없으면 지원일, 그것도 없으면 '일정 미정'.
 */
export function getCardSummary(
  application: ApplicationCardData,
  today: string | Date,
): CardSummary {
  const { currentStatus, closedAt, appliedAt, schedules } = application;

  if (isClosedStatus(currentStatus)) {
    const label = APPLICATION_STATUS_LABEL[currentStatus];
    return {
      kind: currentStatus === 'ACCEPTED' ? 'accepted' : 'closed',
      text: closedAt
        ? `${label} · ${formatKstMonthDay(closedAt as string)}`
        : label,
    };
  }

  const todayKey = toKstDateKey(today);
  const next = schedules
    .flatMap((schedule) =>
      !schedule.isCompleted &&
      schedule.scheduledAt &&
      toKstDateKey(schedule.scheduledAt as string) >= todayKey
        ? [{ title: schedule.title, at: schedule.scheduledAt as string }]
        : [],
    )
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))[0];

  if (next) {
    return {
      kind: 'schedule',
      text: `${formatKstMonthDay(next.at)} ${next.title}`,
    };
  }
  return {
    kind: 'schedule',
    text: appliedAt
      ? `${formatKstMonthDay(appliedAt as string)} 지원`
      : '일정 미정',
  };
}
