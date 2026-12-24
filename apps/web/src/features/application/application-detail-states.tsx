import type { ReactNode } from 'react';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';

export function ApplicationDetailLoading() {
  return (
    <div role="status" className="px-4 py-6 md:px-content-gutter">
      <span className="sr-only">지원 건을 불러오는 중</span>
      <div aria-hidden="true" className="space-y-4 motion-safe:animate-pulse">
        <div className="h-16 rounded-card bg-surface-muted" />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="h-72 rounded-card bg-surface-page" />
          <div className="h-72 rounded-card bg-surface-page" />
        </div>
      </div>
    </div>
  );
}

export function ApplicationDetailError({ action }: { action?: ReactNode }) {
  return (
    <ErrorState
      title="지원 건을 불러오지 못했어요"
      description="잠시 후 다시 시도해 주세요."
      actions={action}
    />
  );
}

export function ApplicationNotFound({ action }: { action?: ReactNode }) {
  return (
    <EmptyState
      title="지원 건을 찾을 수 없어요"
      description="삭제됐거나 접근할 수 없는 지원 건이에요."
      actions={action}
    />
  );
}
