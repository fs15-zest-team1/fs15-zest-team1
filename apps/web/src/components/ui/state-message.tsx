import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type StateMessageProps = {
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  layout?: 'centered' | 'compact';
  className?: string;
};

export function StateMessage({
  title,
  description,
  icon,
  actions,
  layout = 'centered',
  className,
  error = false,
}: StateMessageProps & { error?: boolean }) {
  const compact = layout === 'compact';
  return (
    <div
      className={cn(
        'flex flex-col gap-4 rounded-card border',
        error
          ? 'border-status-negative-border bg-status-negative-background'
          : 'border-line bg-surface-page',
        compact
          ? 'items-start px-4 py-3.5'
          : 'items-center px-6 py-12 text-center',
        className,
      )}
    >
      {icon != null && (
        <span
          aria-hidden="true"
          className={cn(
            'inline-flex shrink-0 [&_svg]:size-full',
            compact ? 'size-6' : 'size-10',
            error ? 'text-status-negative-strong' : 'text-content-secondary',
          )}
        >
          {icon}
        </span>
      )}
      <div role={error ? 'alert' : 'status'} className="min-w-0 space-y-2">
        <p
          className={cn(
            'text-content-primary',
            compact
              ? 'text-emphasis'
              : error
                ? 'text-heading-2'
                : 'text-page-title',
          )}
        >
          {title}
        </p>
        {description != null && (
          <div
            className={cn(
              'text-content-secondary',
              compact ? 'text-body-small' : 'text-body',
            )}
          >
            {description}
          </div>
        )}
      </div>
      {actions != null && (
        <div
          className={cn(
            'flex flex-wrap items-center gap-2',
            !compact && 'justify-center',
          )}
        >
          {actions}
        </div>
      )}
    </div>
  );
}
