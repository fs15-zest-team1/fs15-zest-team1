import { ChevronDown } from 'lucide-react';
import Link from 'next/link';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cn } from '@/lib/cn';

type AccountInfo = {
  name: string;
  caption: string;
  avatar?: ReactNode;
  variant?: 'member' | 'admin';
  className?: string;
};

export type SidebarAccountProps = AccountInfo &
  (
    | { href: string; ref?: never }
    | ({ href?: never } & Omit<ComponentPropsWithRef<'button'>, 'children'>)
  );

// Can be a link or a native button, including an existing Drawer trigger.
export function SidebarAccount({
  name,
  caption,
  avatar,
  variant = 'member',
  className,
  href,
  ...buttonProps
}: SidebarAccountProps) {
  const classes = cn(
    'flex min-h-control-hit w-full min-w-0 items-center gap-2.5 rounded-control text-left hover:bg-surface-muted',
    variant === 'member' && 'px-2',
    className,
  );
  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          'flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-control text-label',
          variant === 'admin'
            ? 'bg-brand-subtle text-brand-subtle-foreground'
            : 'bg-surface-default text-content-primary',
        )}
      >
        {avatar ?? Array.from(name)[0]}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-label" title={name}>
          {name}
        </span>
        <span className="block truncate text-caption text-content-secondary">
          {caption}
        </span>
      </span>
      {variant === 'member' && (
        <ChevronDown aria-hidden="true" className="size-3.5 shrink-0" />
      )}
    </>
  );

  if (href !== undefined) {
    return (
      <Link href={href} className={classes}>
        {content}
      </Link>
    );
  }

  return (
    <button {...buttonProps} type="button" className={classes}>
      {content}
    </button>
  );
}
