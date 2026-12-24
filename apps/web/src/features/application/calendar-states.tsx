import type { ReactNode } from 'react';
import { ErrorState } from '@/components/ui/error-state';

export function CalendarLoading() {
  return (
    <div role="status">
      <span className="sr-only">일정을 불러오는 중</span>
      <div
        aria-hidden="true"
        className="grid gap-4 motion-safe:animate-pulse lg:grid-cols-[minmax(0,1fr)_15rem]"
      >
        <div className="h-112 rounded-card bg-surface-muted" />
        <div className="space-y-2">
          <div className="h-24 rounded-card bg-surface-muted" />
          <div className="h-24 rounded-card bg-surface-muted" />
          <div className="h-24 rounded-card bg-surface-muted" />
        </div>
      </div>
    </div>
  );
}

export function CalendarError({ action }: { action?: ReactNode }) {
  return (
    <ErrorState
      title="일정을 불러오지 못했어요"
      description="잠시 후 다시 시도해 주세요."
      actions={action}
    />
  );
}
