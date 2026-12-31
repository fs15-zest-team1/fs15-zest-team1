import { cn } from '@/lib/cn';
import { buildMonthWeeks, WEEKDAYS } from './date';
import type { DatedSchedule } from './schedule-selectors';

const MAX_CHIPS = 2;

type MonthEntry = Pick<
  DatedSchedule,
  'id' | 'dateKey' | 'title' | 'isCompleted'
> & {
  /** 제목이 말줄임돼도 남겨야 하는 말. */
  suffix?: string;
};

/** 전형 일정과 스펙 만료를 나눠 센다. 0인 쪽은 뺀다. */
export function countLabel(schedules: number, expiries: number) {
  return [
    (schedules || !expiries) && `일정 ${schedules}개`,
    expiries && `스펙 만료 ${expiries}개`,
  ]
    .filter(Boolean)
    .join(', ');
}

export type MonthGridProps = {
  monthKey: string;
  todayKey: string;
  selectedKey?: string;
  /** 날짜 칸에 표시할 전형 일정과 스펙 만료. */
  schedules: readonly MonthEntry[];
  onSelect: (dateKey: string) => void;
};

export function MonthGrid({
  monthKey,
  todayKey,
  selectedKey,
  schedules,
  onSelect,
}: MonthGridProps) {
  const [year, month] = monthKey.split('-').map(Number);

  return (
    <table className="w-full table-fixed border-collapse">
      <caption className="sr-only">
        {year}년 {month}월 일정
      </caption>
      <thead>
        <tr>
          {WEEKDAYS.map((weekday) => (
            <th
              key={weekday}
              scope="col"
              className="pb-2 text-caption text-content-secondary"
            >
              {weekday}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {buildMonthWeeks(monthKey).map((week) => (
          <tr key={week[0]}>
            {week.map((dateKey) => {
              const items = schedules.filter(
                (schedule) => schedule.dateKey === dateKey,
              );
              const [, cellMonth, cellDay] = dateKey.split('-').map(Number);
              const outside = !dateKey.startsWith(monthKey);
              const selected = dateKey === selectedKey;
              const today = dateKey === todayKey;
              const expiries = items.filter((item) => item.suffix).length;
              return (
                <td
                  key={dateKey}
                  className={cn(
                    'h-20 border border-line p-0 align-top',
                    selected && 'bg-selection-subtle',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelect(dateKey)}
                    aria-pressed={selected}
                    aria-current={today ? 'date' : undefined}
                    aria-label={`${cellMonth}월 ${cellDay}일${
                      items.length
                        ? `, ${countLabel(items.length - expiries, expiries)}: ${items
                            .map((item) =>
                              item.suffix
                                ? `${item.title} ${item.suffix}`
                                : item.title,
                            )
                            .join(', ')}`
                        : ''
                    }`}
                    className="@container flex h-full w-full min-w-0 cursor-pointer flex-col items-start gap-1 p-1.5 text-left focus-visible:outline-offset-[-2px]"
                  >
                    <span
                      className={cn(
                        'flex size-5 items-center justify-center rounded-full text-caption',
                        outside && 'text-content-secondary',
                        today && 'border border-focus',
                        selected && 'bg-selection',
                      )}
                    >
                      {cellDay}
                    </span>
                    {items.slice(0, MAX_CHIPS).map((item) => (
                      <span
                        key={item.id}
                        className={cn(
                          'flex max-w-full flex-col rounded-tight bg-surface-muted px-1.5 text-caption @[6rem]:flex-row @[6rem]:gap-1',
                          item.isCompleted &&
                            'text-content-secondary line-through',
                        )}
                      >
                        <span className="truncate">{item.title}</span>
                        {item.suffix && (
                          <span className="shrink-0">{item.suffix}</span>
                        )}
                      </span>
                    ))}
                    {items.length > MAX_CHIPS && (
                      <span className="text-caption text-content-secondary">
                        +{items.length - MAX_CHIPS}
                      </span>
                    )}
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
