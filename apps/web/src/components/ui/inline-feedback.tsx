import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

const variants = {
  info: {
    style: 'border-line-primary bg-surface-page',
    icon: Info,
    iconStyle: 'text-content-secondary',
  },
  success: {
    style: 'border-status-positive-border bg-status-positive-background',
    icon: CircleCheck,
    iconStyle: 'text-growth-foreground',
  },
  warning: {
    style: 'border-transparent bg-brand-subtle',
    icon: TriangleAlert,
    iconStyle: 'text-brand-subtle-foreground',
  },
  error: {
    style: 'border-status-negative-border bg-status-negative-background',
    icon: CircleAlert,
    iconStyle: 'text-status-negative-strong',
  },
} as const;

export type InlineFeedbackProps = {
  variant?: keyof typeof variants;
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

export function InlineFeedback({
  variant = 'info',
  title,
  description,
  icon,
  actions,
  className,
}: InlineFeedbackProps) {
  const config = variants[variant];
  const Icon = config.icon;
  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-card border px-4 py-3.5 text-content-primary',
        config.style,
        className,
      )}
    >
      <div
        role={variant === 'error' ? 'alert' : 'status'}
        className="flex items-start gap-2"
      >
        {icon !== null && (
          <span
            aria-hidden="true"
            className={cn(
              'mt-1 inline-flex size-4 shrink-0 [&_svg]:size-full',
              config.iconStyle,
            )}
          >
            {icon ?? <Icon />}
          </span>
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-emphasis">{title}</p>
          {description != null && (
            <div className="text-body-small">{description}</div>
          )}
        </div>
      </div>
      {actions != null && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}
