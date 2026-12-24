import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { BrandLogo } from './brand-logo';
import type { NavigationItem } from './navigation';

export type PublicHeaderProps = {
  brandHref?: string;
  items: readonly NavigationItem[];
  activeItemId?: string;
  auth:
    | { status: 'guest' | 'authenticated'; action: ReactNode }
    | { status: 'pending'; action?: ReactNode };
  className?: string;
};

export function PublicHeader({
  brandHref,
  items,
  activeItemId,
  auth,
  className,
}: PublicHeaderProps) {
  return (
    <header
      className={cn(
        'min-h-public-header flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line bg-surface-default px-4 py-2 md:px-content-gutter xl:px-public-gutter',
        className,
      )}
    >
      <BrandLogo href={brandHref} />
      <div className="flex min-w-0 flex-wrap items-center gap-[23px]">
        <nav aria-label="공개 내비게이션">
          <ul className="flex flex-wrap items-center gap-4">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  aria-current={activeItemId === item.id ? 'page' : undefined}
                  className="flex min-h-control-hit items-center gap-1.5 rounded-tight text-label text-content-primary hover:underline"
                >
                  {item.icon && (
                    <span aria-hidden="true" className="shrink-0">
                      {item.icon}
                    </span>
                  )}
                  {item.label}
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 shrink-0"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div
          className="flex items-center"
          aria-busy={auth.status === 'pending'}
        >
          {auth.action}
        </div>
      </div>
    </header>
  );
}
