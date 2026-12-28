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
        // 회원·관리자는 좁은 화면에서 사이드바 대신 상단 바를 위에 둔다.
        isPublic ? 'flex-col' : 'flex-col md:flex-row',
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
