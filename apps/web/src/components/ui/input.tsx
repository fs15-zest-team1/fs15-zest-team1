import type { ComponentPropsWithRef } from 'react';
import { cn } from '@/lib/cn';
import { formControlClasses } from './form-control';

export type InputProps = Omit<ComponentPropsWithRef<'input'>, 'size'> & {
  size?: 'default' | 'compact';
  invalid?: boolean;
};

export function Input({
  size = 'default',
  type = 'text',
  invalid = false,
  'aria-invalid': ariaInvalid,
  className,
  ...props
}: InputProps) {
  return (
    <input
      {...props}
      type={type}
      aria-invalid={invalid || ariaInvalid || undefined}
      className={cn(
        formControlClasses,
        'rounded-control px-3',
        size === 'compact' ? 'h-control' : 'h-11',
        className,
      )}
    />
  );
}
