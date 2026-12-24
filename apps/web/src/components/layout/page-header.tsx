import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type PageHeaderProps = {
  title: ReactNode;
  leading?: ReactNode;
  meta?: ReactNode;
  description?: ReactNode;
  descriptionSize?: 'default' | 'small';
  actions?: ReactNode;
  className?: string;
};

export function PageHeader({
  title,
  leading,
  meta,
  description,
  descriptionSize = 'default',
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        'flex flex-wrap items-center justify-between gap-4',
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 basis-72 items-center gap-4">
        {leading != null && <div className="shrink-0">{leading}</div>}
        <div className="min-w-0 flex-1 space-y-[5px]">
          {meta != null && (
            <div className="flex flex-wrap items-center gap-2 text-label">
              {meta}
            </div>
          )}
          <h1 className="text-page-title break-words">{title}</h1>
          {description != null && (
            <div
              className={cn(
                'break-words text-content-secondary',
                descriptionSize === 'small' ? 'text-body-small' : 'text-body',
              )}
            >
              {description}
            </div>
          )}
        </div>
      </div>
      {actions != null && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </header>
  );
}
