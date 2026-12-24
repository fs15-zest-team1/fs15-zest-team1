import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';
import { ApplicationCard } from './application-card';
import { BOARD_COLUMNS } from './status';
import type { ApplicationCardData } from './types';

const columnDots: Record<string, string> = {
  interested: 'bg-content-secondary',
  applied: 'bg-brand-subtle-foreground',
  'doc-passed': 'bg-growth-indicator',
  interview: 'bg-growth-indicator',
  closed: 'bg-content-secondary',
};

export type ApplicationBoardProps = {
  applications: readonly ApplicationCardData[];
  /** 다음 일정을 고르는 기준 시각 (ISO 8601). */
  today: string;
  getHref?: (application: ApplicationCardData) => string;
};

export function ApplicationBoard({
  applications,
  today,
  getHref,
}: ApplicationBoardProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h2 className="text-emphasis">전체 지원</h2>
        <Badge size="small">{applications.length}건</Badge>
      </div>
      <div className="grid grid-cols-[repeat(5,minmax(11rem,1fr))] gap-3 overflow-x-auto">
        {BOARD_COLUMNS.map((column) => {
          const items = applications.filter((application) =>
            column.statuses.includes(application.currentStatus),
          );
          const headingId = `application-column-${column.id}`;
          return (
            <section
              key={column.id}
              aria-labelledby={headingId}
              className="flex min-h-56 min-w-0 flex-col gap-2 rounded-card bg-surface-page p-2"
            >
              <div className="flex items-center justify-between gap-2 px-1 py-1 text-label">
                <h3 id={headingId} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'size-1.5 rounded-full',
                      columnDots[column.id],
                    )}
                  />
                  {column.label}
                </h3>
                <span className="text-content-secondary">{items.length}</span>
              </div>
              <ul className="flex flex-col gap-2">
                {items.map((application) => (
                  <li key={application.id}>
                    <ApplicationCard
                      application={application}
                      today={today}
                      href={getHref?.(application)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <p className="text-caption text-content-secondary">
        종료에는 최종 합격, 불합격, 지원 철회가 포함됩니다.
      </p>
    </div>
  );
}
