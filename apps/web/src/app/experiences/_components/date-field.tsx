'use client';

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
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const selected = parseIso(value);
  const today = new Date();
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => selected ?? today);

  function setButtonNode(node: HTMLButtonElement | null) {
    buttonRef.current = node;
    if (typeof forwardedRef === 'function') forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  }

  function closeDialog(restoreFocus: boolean) {
    setOpen(false);
    if (restoreFocus) buttonRef.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    function handlePointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') closeDialog(true);
    }
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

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

  return (
    <div ref={rootRef} className="relative">
      <button
        {...props}
        ref={setButtonNode}
        id={fieldId}
        type="button"
        role="combobox"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? `${fieldId}-dialog` : undefined}
        aria-invalid={isInvalid || undefined}
        onClick={() => {
          if (disabled) return;
          if (selected) setCursor(selected);
          setOpen((current) => !current);
        }}
        className={cn(
          'flex h-11 w-full items-center justify-between rounded-control border border-control-boundary bg-surface-default px-3 text-left text-body-small text-content-primary',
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
      {open && !disabled && (
        <div
          id={`${fieldId}-dialog`}
          role="dialog"
          aria-label="날짜 선택"
          className="absolute z-20 mt-2 w-[280px] rounded-card border border-line bg-surface-default p-3 shadow-lg"
        >
          <div className="mb-3 flex items-center justify-between">
            <p className="text-label">
              {cursor.getFullYear()}년 {cursor.getMonth() + 1}월
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="text-label text-content-secondary"
                onClick={() =>
                  setCursor(
                    new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1),
                  )
                }
              >
                이전
              </button>
              <button
                type="button"
                className="text-label text-content-secondary"
                onClick={() =>
                  setCursor(
                    new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1),
                  )
                }
              >
                다음
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-caption text-content-secondary">
            {WEEKDAYS.map((day) => (
              <span key={day} className="py-1">
                {day}
              </span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((cell) => {
              const isSelected = cell.iso === value;
              const isToday =
                cell.iso ===
                toIso(today.getFullYear(), today.getMonth(), today.getDate());
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    onChange(cell.iso);
                    closeDialog(true);
                  }}
                  className={cn(
                    'flex size-8 items-center justify-center rounded-full text-body-small',
                    cell.current
                      ? 'text-content-primary'
                      : 'text-content-secondary',
                    isSelected && 'bg-selection text-selection-foreground',
                    !isSelected && isToday && 'ring-1 ring-selection-border',
                    !isSelected && 'hover:bg-surface-muted',
                  )}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
          {value && (
            <button
              type="button"
              className="mt-3 w-full text-label text-content-secondary"
              onClick={() => {
                onChange(null);
                closeDialog(true);
              }}
            >
              선택 해제
            </button>
          )}
        </div>
      )}
    </div>
  );
}
