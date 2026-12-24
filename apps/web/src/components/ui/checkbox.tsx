import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';

export type CheckboxProps = Omit<
  ComponentPropsWithRef<'input'>,
  'type' | 'size' | 'children'
> & {
  label?: ReactNode;
};

export function Checkbox({
  label,
  disabled,
  className,
  ...props
}: CheckboxProps) {
  return (
    <label
      className={cn(
        'inline-flex items-start gap-2 text-body-small',
        disabled
          ? 'cursor-not-allowed text-action-disabled-foreground'
          : 'cursor-pointer text-content-primary',
        className,
      )}
    >
      <span className="relative inline-flex size-6 shrink-0 items-center justify-center">
        <input
          {...props}
          type="checkbox"
          disabled={disabled}
          className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed forced-colors:opacity-100"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none size-4.5 rounded-[5px] border-[1.5px] border-control-boundary bg-surface-default peer-checked:border-selection-border peer-checked:bg-selection peer-focus-visible:outline-solid peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-disabled:border-line-strong peer-disabled:bg-action-disabled peer-disabled:peer-checked:border-line-strong peer-disabled:peer-checked:bg-action-disabled forced-colors:hidden"
        />
        <Check
          aria-hidden="true"
          strokeWidth={2.5}
          className="pointer-events-none absolute size-3 text-selection-foreground opacity-0 peer-checked:opacity-100 peer-disabled:text-action-disabled-foreground forced-colors:hidden"
        />
      </span>
      {label != null && <span className="py-px">{label}</span>}
    </label>
  );
}
