import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cn } from '@/lib/cn';

const variants = {
  neutral: 'bg-surface-page text-content-secondary',
  accent: 'bg-brand-subtle text-brand-subtle-foreground',
  growth: 'bg-growth-background text-growth-foreground',
  success: 'bg-status-positive-background text-content-primary',
  warning: 'bg-status-caution-background text-content-primary',
  error: 'bg-status-negative-background text-content-primary',
} as const;

export type BadgeProps = Omit<ComponentPropsWithRef<'span'>, 'children'> & {
  variant?: keyof typeof variants;
  size?: 'default' | 'small';
  icon?: ReactNode;
  children: ReactNode;
};

export function Badge({
  variant = 'neutral',
  size = 'default',
  icon,
  children,
  className,
  ...props
}: BadgeProps) {
  const small = size === 'small';

  return (
    <span
      {...props}
      className={cn(
        'inline-flex w-fit max-w-full items-center gap-1 rounded-control py-1',
        small ? 'min-h-6 px-1.5 text-caption' : 'min-h-7 px-2 text-label',
        variants[variant],
        className,
      )}
    >
      {icon && (
        <span
          aria-hidden="true"
          className={cn(
            'inline-flex shrink-0 [&_svg]:size-full',
            small ? 'size-3' : 'size-4',
          )}
        >
          {icon}
        </span>
      )}
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </span>
  );
}
