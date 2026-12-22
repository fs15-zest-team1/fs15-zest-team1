import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/cn';

export type BreadcrumbProps = {
  ancestors: readonly { label: string; href: string }[];
  current: string;
  className?: string;
};

export function Breadcrumb({ ancestors, current, className }: BreadcrumbProps) {
  return (
    <nav
      aria-label="현재 위치"
      className={cn(
        'flex min-h-breadcrumb shrink-0 items-center border-b border-line bg-surface-default px-4 py-3 md:px-content-gutter',
        className,
      )}
    >
      <ol className="flex min-w-0 flex-wrap items-center gap-2 text-label">
        {ancestors.map((item, index) => (
          <li
            key={`${item.href}-${index}`}
            className="flex min-w-0 items-center gap-2"
          >
            <Link
              href={item.href}
              className="min-w-0 rounded-tight break-words text-content-secondary hover:underline"
            >
              {item.label}
            </Link>
            <ChevronRight
              aria-hidden="true"
              className="size-3.5 shrink-0 text-content-secondary"
            />
          </li>
        ))}
        <li
          aria-current="page"
          className="min-w-0 break-words text-content-primary"
        >
          {current}
        </li>
      </ol>
    </nav>
  );
}
