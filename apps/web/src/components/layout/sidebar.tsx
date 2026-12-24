import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { BrandLogo } from './brand-logo';
import { MobileNavigation } from './mobile-navigation';
import type { NavigationItem } from './navigation';

export type SidebarProps = {
  brandHref?: string;
  items: readonly NavigationItem[];
  activeItemId?: string;
  account?: ReactNode;
  className?: string;
};

export function Sidebar({
  variant,
  brandHref,
  items,
  activeItemId,
  account,
  className,
}: SidebarProps & { variant: 'member' | 'admin' }) {
  const admin = variant === 'admin';

  const menu = (
    <>
      <nav
        aria-label={admin ? '관리자 내비게이션' : '회원 내비게이션'}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {admin && (
          <div className="mb-1 px-3 pb-2 text-caption text-content-secondary">
            관리자 운영
          </div>
        )}
        <ul className="flex flex-col gap-1">
          {items.map((item) => {
            const active = item.id === activeItemId;
            return (
              <li key={item.id}>
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-[42px] items-center rounded-control py-1.5 focus-visible:outline-offset-[-2px]',
                    admin ? 'gap-2.5 px-2.5' : 'gap-[11px] px-3',
                    active
                      ? cn(
                          'bg-selection-subtle text-emphasis',
                          admin
                            ? 'text-brand-subtle-foreground'
                            : 'text-selection-foreground',
                        )
                      : cn(
                          'text-label hover:bg-surface-muted',
                          admin
                            ? 'text-content-primary'
                            : 'text-content-secondary',
                        ),
                  )}
                >
                  {item.icon && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex shrink-0 items-center justify-center [&>svg]:size-[18px]',
                        !admin && 'size-5',
                      )}
                    >
                      {item.icon}
                    </span>
                  )}
                  <span className="min-w-0 break-words">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {account != null && (
        <div className="shrink-0 border-t border-line pt-2.5">{account}</div>
      )}
    </>
  );

  return (
    <>
      <MobileNavigation brand={<BrandLogo href={brandHref} />}>
        {menu}
      </MobileNavigation>
      <aside
        aria-label={admin ? '관리자 작업 공간' : '회원 작업 공간'}
        className={cn(
          'hidden h-full w-sidebar shrink-0 flex-col gap-4 border-r border-line bg-surface-page pr-[15px] pb-4 pl-4 md:flex',
          className,
        )}
      >
        <div className="flex h-[74px] shrink-0 items-center px-2">
          <BrandLogo href={brandHref} />
        </div>
        {menu}
      </aside>
    </>
  );
}
