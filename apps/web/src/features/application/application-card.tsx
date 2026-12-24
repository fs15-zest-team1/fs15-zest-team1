import { CalendarDays, Check, CircleMinus } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/cn';
import { getCardSummary } from './card-summary';
import type { ApplicationCardData } from './types';

const summaryIcons = {
  schedule: CalendarDays,
  accepted: Check,
  closed: CircleMinus,
} as const;

export type ApplicationCardProps = {
  application: ApplicationCardData;
  today: string;
  /** 지원 건 상세 경로. 상세 화면이 생기기 전에는 생략한다. */
  href?: string;
};

export function ApplicationCard({
  application,
  today,
  href,
}: ApplicationCardProps) {
  const { companyName, positionTitle } = application;
  const summary = getCardSummary(application, today);
  const Icon = summaryIcons[summary.kind];

  return (
    <article className="relative flex min-w-0 flex-col gap-2 rounded-card border border-line bg-surface-default p-3">
      <div className="flex min-w-0 items-center gap-2 text-caption text-content-secondary">
        <span
          aria-hidden="true"
          className="flex size-6 shrink-0 items-center justify-center rounded-control bg-surface-page text-content-primary"
        >
          {Array.from(companyName)[0]}
        </span>
        <span className="truncate" title={companyName}>
          {companyName}
        </span>
      </div>
      <h3 className="text-emphasis break-words">
        {href ? (
          <Link href={href} className="after:absolute after:inset-0">
            {positionTitle}
          </Link>
        ) : (
          positionTitle
        )}
      </h3>
      <p
        className={cn(
          'flex min-w-0 items-center gap-1.5 text-caption',
          summary.kind === 'accepted'
            ? 'text-growth-foreground'
            : 'text-content-secondary',
        )}
      >
        <Icon aria-hidden="true" className="size-3.5 shrink-0" />
        <span className="truncate" title={summary.text}>
          {summary.text}
        </span>
      </p>
    </article>
  );
}
