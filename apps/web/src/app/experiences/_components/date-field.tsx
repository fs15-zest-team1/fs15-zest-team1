'use client';

import * as PopoverPrimitive from '@radix-ui/react-popover';
import { CalendarDays } from 'lucide-react';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithRef,
} from 'react';
import { cn } from '@/lib/cn';
import { formatDate } from '../_lib/format';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
const YEAR_PAGE_SIZE = 12;

type CalendarView = 'day' | 'month' | 'year';

export type DateFieldProps = Omit<
  ComponentPropsWithRef<'button'>,
  'value' | 'onChange'
> & {
  value: string | null;
  onChange: (value: string | null) => void;
  invalid?: boolean;
  'aria-invalid'?: boolean | 'true' | 'false';
};

function toIso(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseIso(value: string | null): Date | null {
  if (!value) return null;
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

function yearPageStart(year: number): number {
  return year - (year % YEAR_PAGE_SIZE);
}

function startOfMonth(year: number, month: number): Date {
  return new Date(year, month, 1);
}

export function DateField({
  value,
  onChange,
  invalid = false,
  disabled,
  id,
  className,
  'aria-invalid': ariaInvalid,
  ref: forwardedRef,
  ...props
}: DateFieldProps) {
  const isInvalid = invalid || ariaInvalid === true || ariaInvalid === 'true';
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const selected = parseIso(value);
  const today = new Date();
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => selected ?? today);
  const [view, setView] = useState<CalendarView>('day');
  const [yearPage, setYearPage] = useState(() =>
    yearPageStart((selected ?? today).getFullYear()),
  );

  function setButtonNode(node: HTMLButtonElement | null) {
    buttonRef.current = node;
    if (typeof forwardedRef === 'function') forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  }

  function handleOpenChange(next: boolean) {
    if (disabled && next) return;
    if (next) {
      const nextCursor = selected ?? today;
      setCursor(nextCursor);
      setView('day');
      setYearPage(yearPageStart(nextCursor.getFullYear()));
    }
    setOpen(next);
  }

  function focusPanelControl() {
    const panel = panelRef.current;
    if (!panel) return;
    const selectedControl = panel.querySelector<HTMLButtonElement>(
      '[data-selected="true"]',
    );
    const firstControl = panel.querySelector<HTMLButtonElement>('button');
    (selectedControl ?? firstControl)?.focus();
  }

  useEffect(() => {
    if (!open) return;
    focusPanelControl();
  }, [open, view]);

  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevDays = new Date(year, month, 0).getDate();
    const items: { iso: string; day: number; current: boolean }[] = [];

    for (let index = firstDay - 1; index >= 0; index -= 1) {
      const day = prevDays - index;
      const date = new Date(year, month - 1, day);
      items.push({
        iso: toIso(date.getFullYear(), date.getMonth(), day),
        day,
        current: false,
      });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      items.push({ iso: toIso(year, month, day), day, current: true });
    }
    while (items.length % 7 !== 0) {
      const day = items.length - (firstDay + daysInMonth) + 1;
      const date = new Date(year, month + 1, day);
      items.push({
        iso: toIso(date.getFullYear(), date.getMonth(), day),
        day,
        current: false,
      });
    }
    return items;
  }, [cursor]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const years = Array.from(
    { length: YEAR_PAGE_SIZE },
    (_, index) => yearPage + index,
  );
  const title =
    view === 'day'
      ? `${year}년 ${month + 1}월`
      : view === 'month'
        ? `${year}년`
        : `${yearPage} – ${yearPage + YEAR_PAGE_SIZE - 1}`;
  const dialogLabel =
    view === 'day' ? '날짜 선택' : view === 'month' ? '월 선택' : '연도 선택';

  function moveCursor(direction: -1 | 1) {
    if (view === 'day') {
      setCursor(startOfMonth(year, month + direction));
      return;
    }
    if (view === 'month') {
      setCursor(startOfMonth(year + direction, month));
      return;
    }
    setYearPage((current) => current + direction * YEAR_PAGE_SIZE);
  }

  function openMonthView() {
    setView('month');
  }

  function openYearView() {
    setYearPage(yearPageStart(year));
    setView('year');
  }

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <PopoverPrimitive.Trigger asChild>
        <button
          {...props}
          ref={setButtonNode}
          id={fieldId}
          type="button"
          role="combobox"
          disabled={disabled}
          aria-expanded={open}
          aria-controls={open ? `${fieldId}-dialog` : undefined}
          aria-invalid={isInvalid || undefined}
          className={cn(
            'flex h-11 w-full items-center justify-between rounded-control border border-line-primary bg-surface-default px-3 text-left text-body-small text-content-primary',
            'focus:border-focus focus:outline-solid focus:outline-2 focus:outline-offset-[-2px] focus:outline-focus',
            'disabled:cursor-not-allowed disabled:border-control-border disabled:bg-control-disabled disabled:text-action-disabled-foreground',
            isInvalid &&
              'border-status-negative-strong focus:border-status-negative-strong focus:outline-status-negative-strong',
            className,
          )}
        >
          <span className={cn(!value && 'text-content-secondary')}>
            {value ? formatDate(value) : disabled ? '—' : '날짜 선택'}
          </span>
          <CalendarDays
            aria-hidden="true"
            className="size-5 shrink-0 text-content-secondary"
          />
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          ref={panelRef}
          id={`${fieldId}-dialog`}
          aria-label={dialogLabel}
          side="bottom"
          align="start"
          sideOffset={8}
          collisionPadding={8}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            focusPanelControl();
          }}
          className="pointer-events-auto z-[60] flex max-h-[var(--radix-popover-content-available-height)] w-[min(344px,calc(100vw-16px))] flex-col items-center gap-4 overflow-y-auto rounded-card border border-line-subtle bg-surface-default p-4 shadow-lg"
        >
          <div className="flex h-10 w-full max-w-[308px] items-center gap-2">
            {view === 'year' ? (
              <p className="min-w-0 flex-1 text-heading-2">{title}</p>
            ) : (
              <button
                type="button"
                className="min-w-0 flex-1 text-left text-heading-2"
                aria-label={
                  view === 'day' ? `${title}, 월 선택` : `${title}, 연도 선택`
                }
                onClick={view === 'day' ? openMonthView : openYearView}
              >
                {title} ▾
              </button>
            )}
            <div className="flex items-center">
              <button
                type="button"
                className="flex h-10 w-[58px] items-center justify-center text-label text-content-primary"
                onClick={() => moveCursor(-1)}
              >
                이전
              </button>
              <button
                type="button"
                className="flex h-10 w-[58px] items-center justify-center text-label text-content-primary"
                onClick={() => moveCursor(1)}
              >
                다음
              </button>
            </div>
          </div>
          {view === 'day' ? (
            <div className="w-full max-w-[308px]">
              <div className="grid grid-cols-7 text-center text-caption text-content-secondary">
                {WEEKDAYS.map((day) => (
                  <span
                    key={day}
                    className="flex h-7 items-center justify-center"
                  >
                    {day}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 border-t border-l border-line-subtle">
                {cells.map((cell) => {
                  const isSelected = cell.iso === value;
                  const isToday =
                    cell.iso ===
                    toIso(
                      today.getFullYear(),
                      today.getMonth(),
                      today.getDate(),
                    );
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      data-selected={isSelected || undefined}
                      onClick={() => {
                        onChange(cell.iso);
                        handleOpenChange(false);
                      }}
                      className={cn(
                        'flex aspect-square w-full items-center justify-center border-r border-b border-line-subtle',
                        isSelected && 'bg-selection-subtle',
                        !isSelected && 'hover:bg-surface-muted',
                      )}
                    >
                      <span
                        className={cn(
                          'flex size-6 items-center justify-center rounded-full text-label',
                          cell.current
                            ? 'text-content-primary'
                            : 'text-content-secondary',
                          isSelected &&
                            'border-[1.5px] border-focus bg-selection text-selection-foreground',
                          !isSelected &&
                            isToday &&
                            'border-[1.5px] border-focus text-focus',
                        )}
                      >
                        {cell.day}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
          {view === 'month' ? (
            <div className="grid w-full max-w-[308px] grid-cols-3 gap-x-1 gap-y-2">
              {MONTHS.map((monthNumber) => {
                const isCurrent = monthNumber === month + 1;
                return (
                  <button
                    key={monthNumber}
                    type="button"
                    data-selected={isCurrent || undefined}
                    aria-pressed={isCurrent}
                    onClick={() => {
                      setCursor(startOfMonth(year, monthNumber - 1));
                      setView('day');
                    }}
                    className={cn(
                      'flex h-14 items-center justify-center rounded-control text-label text-content-primary',
                      isCurrent && 'bg-selection-subtle',
                      !isCurrent && 'hover:bg-surface-muted',
                    )}
                  >
                    {monthNumber}월
                  </button>
                );
              })}
            </div>
          ) : null}
          {view === 'year' ? (
            <div className="grid w-full max-w-[308px] grid-cols-3 gap-x-1 gap-y-2">
              {years.map((yearNumber) => {
                const isCurrent = yearNumber === year;
                return (
                  <button
                    key={yearNumber}
                    type="button"
                    data-selected={isCurrent || undefined}
                    aria-pressed={isCurrent}
                    onClick={() => {
                      setCursor(startOfMonth(yearNumber, month));
                      setView('month');
                    }}
                    className={cn(
                      'flex h-14 items-center justify-center rounded-control text-label text-content-primary',
                      isCurrent && 'bg-selection-subtle',
                      !isCurrent && 'hover:bg-surface-muted',
                    )}
                  >
                    {yearNumber}년
                  </button>
                );
              })}
            </div>
          ) : null}
          {value ? (
            <button
              type="button"
              className="flex h-10 w-full max-w-[308px] items-center justify-center text-label text-content-primary"
              onClick={() => {
                onChange(null);
                handleOpenChange(false);
              }}
            >
              선택 해제
            </button>
          ) : null}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
