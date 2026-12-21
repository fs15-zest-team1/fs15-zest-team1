import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type AppShellProps = {
  breadcrumb?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
} & (
  | { variant: 'public'; header: ReactNode; sidebar?: never }
  | { variant: 'member' | 'admin'; sidebar: ReactNode; header?: never }
);

export function AppShell({
  variant,
  header,
  sidebar,
  breadcrumb,
  children,
  className,
  contentClassName,
}: AppShellProps) {
  const isPublic = variant === 'public';

  return (
    <div
      className={cn(
        'flex h-dvh min-h-0 w-full overflow-hidden bg-surface-default',
        isPublic && 'flex-col',
        className,
      )}
    >
      {isPublic ? header : sidebar}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {breadcrumb}
        <main
          className={cn(
            'min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain px-4 pb-8',
            isPublic
              ? 'pt-11 pb-7 md:px-content-gutter xl:px-public-gutter'
              : cn(
                  'md:px-content-gutter',
                  breadcrumb != null || variant === 'admin' ? 'pt-8' : 'pt-12',
                ),
            contentClassName,
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
