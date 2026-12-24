import type { ComponentPropsWithRef } from 'react';
import { cn } from '@/lib/cn';
import { formControlClasses } from './form-control';

export type TextareaProps = ComponentPropsWithRef<'textarea'> & {
  invalid?: boolean;
};

export function Textarea({
  invalid = false,
  'aria-invalid': ariaInvalid,
  rows = 4,
  className,
  ...props
}: TextareaProps) {
  return (
    <textarea
      {...props}
      rows={rows}
      aria-invalid={invalid || ariaInvalid || undefined}
      className={cn(
        formControlClasses,
        'min-h-29 resize-y overflow-y-auto rounded-card px-3 py-3',
        className,
      )}
    />
  );
}
