'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/cn';
import { buildMonthWeeks, shiftMonth, WEEKDAYS } from './date';

export type DatePickerProps = {
  id: string;
  /** YYYY-MM-DD. 빈 문자열이면 일시 미정. */
  value: string;
  todayKey: string;
  onChange: (value: string) => void;
};

export function DatePicker({ id, value, todayKey, onChange }: DatePickerProps) {
  const [monthKey, setMonthKey] = useState((value || todayKey).slice(0, 7));
  const [year, month] = monthKey.split('-').map(Number);

  return (
    <div className="space-y-3 rounded-card border border-line p-4">
      <Input
        size="compact"
        id={id}
        type="date"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          if (event.target.value) setMonthKey(event.target.value.slice(0, 7));
        }}
      />
      <div className="flex items-center justify-between gap-2">
        <p aria-live="polite" className="text-heading-2">
          {year}년 {month}월
        </p>
        <div className="-mr-3.5 flex">
          <Button
            variant="tertiary"
            size="compact"
            aria-label="이전 달"
            onClick={() => setMonthKey((key) => shiftMonth(key, -1))}
          >
            이전
          </Button>
          <Button
            variant="tertiary"
            size="compact"
            aria-label="다음 달"
            onClick={() => setMonthKey((key) => shiftMonth(key, 1))}
          >
            다음
          </Button>
        </div>
      </div>
      <table className="w-full table-fixed border-collapse text-center">
        <caption className="sr-only">날짜 선택</caption>
        <thead>
          <tr>
            {WEEKDAYS.map((weekday) => (
              <th
                key={weekday}
                scope="col"
                className="pb-1 text-caption text-content-secondary"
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
                const [, cellMonth, cellDay] = dateKey.split('-').map(Number);
                const selected = dateKey === value;
                return (
                  <td key={dateKey} className="border border-line p-0">
                    <button
                      type="button"
                      aria-label={`${cellMonth}월 ${cellDay}일`}
                      aria-pressed={selected}
                      aria-current={dateKey === todayKey ? 'date' : undefined}
                      onClick={() => {
                        onChange(dateKey);
                        setMonthKey(dateKey.slice(0, 7));
                      }}
                      className={cn(
                        'flex h-10 w-full cursor-pointer items-center justify-center text-caption focus-visible:outline-offset-[-2px]',
                        !dateKey.startsWith(monthKey) &&
                          'text-content-secondary',
                        selected && 'bg-selection-subtle',
                      )}
                    >
                      <span
                        className={cn(
                          'flex size-6 items-center justify-center rounded-full',
                          dateKey === todayKey && 'border border-focus',
                          selected && 'bg-selection',
                        )}
                      >
                        {cellDay}
                      </span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {value && (
        <Button
          variant="tertiary"
          size="compact"
          className="-ml-3.5"
          onClick={() => onChange('')}
        >
          일시 미정으로 두기
        </Button>
      )}
    </div>
  );
}
