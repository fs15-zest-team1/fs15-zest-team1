import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';
import { summaryIcons } from './application-card';
import { getCardSummary } from './card-summary';
import { APPLICATION_STATUS_LABEL, isClosedStatus } from './status';
import type { ApplicationCardData } from './types';

export type ApplicationRowsProps = {
  applications: readonly ApplicationCardData[];
  /** 다음 일정을 고르는 기준 시각 (ISO 8601). */
  today: string;
  getHref?: (application: ApplicationCardData) => string;
};

/** 지원함 리스트 보기. 채용 공고 목록(SCR-JOB-001)의 행 구성을 따른다. */
export function ApplicationRows({
  applications,
  today,
  getHref,
}: ApplicationRowsProps) {
  return (
    <ul aria-label="지원 목록" className="flex flex-col gap-3">
      {applications.map((application) => {
        const { id, companyName, positionTitle, currentStatus } = application;
        const summary = getCardSummary(application, today);
        const Icon = summaryIcons[summary.kind];
        const href = getHref?.(application);
        return (
          <li key={id}>
            <article className="relative flex min-w-0 items-center gap-3.5 rounded-card border border-line bg-surface-default p-4">
              <span
                aria-hidden="true"
                className="flex size-11 shrink-0 items-center justify-center rounded-control bg-surface-page text-emphasis"
              >
                {Array.from(companyName)[0]}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="truncate text-caption text-content-secondary">
                  {companyName}
                </p>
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
                  <span className="truncate">{summary.text}</span>
                </p>
              </div>
              <Badge
                size="small"
                className="shrink-0 px-2"
                variant={
                  isClosedStatus(currentStatus) && currentStatus !== 'ACCEPTED'
                    ? 'neutral'
                    : 'growth'
                }
              >
                {APPLICATION_STATUS_LABEL[currentStatus]}
              </Badge>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
            </article>
          </li>
        );
      })}
    </ul>
  );
}
