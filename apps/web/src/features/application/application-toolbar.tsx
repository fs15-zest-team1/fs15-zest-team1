import { Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { ApplicationStatus } from '@/gql/graphql';
import { cn } from '@/lib/cn';
import {
  type ApplicationFilters,
  type ApplicationView,
  getStatusOptions,
  ROLE_OPTIONS,
} from './application-filters';

const views: { value: ApplicationView; label: string }[] = [
  { value: 'board', label: '칸반' },
  { value: 'list', label: '리스트' },
];

export type ApplicationToolbarProps = {
  view: ApplicationView;
  onViewChange: (view: ApplicationView) => void;
  filters: ApplicationFilters;
  onFiltersChange: (filters: ApplicationFilters) => void;
  /** 지금 보이는 건수. 조회에 실패하면 없다. */
  count?: number;
  /** 검색이나 필터가 걸렸는지. */
  filtered?: boolean;
  statusCounts?: readonly { status: ApplicationStatus; count: number }[];
};

export function ApplicationToolbar({
  view,
  onViewChange,
  filters,
  onFiltersChange,
  count,
  filtered = false,
  statusCounts,
}: ApplicationToolbarProps) {
  const set = <K extends keyof ApplicationFilters>(
    key: K,
    value: ApplicationFilters[K],
  ) => onFiltersChange({ ...filters, [key]: value });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-emphasis">
            {filtered ? '검색 결과' : '전체 지원'}
          </h2>
          {count !== undefined && <Badge size="small">{count}건</Badge>}
        </div>
        <div
          role="group"
          aria-label="보기 방식"
          className="flex gap-0.5 rounded-control border border-line bg-surface-page p-0.5"
        >
          {views.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={view === item.value}
              onClick={() => onViewChange(item.value)}
              className={cn(
                'h-7 min-w-17 cursor-pointer rounded-tight border px-3 text-label focus-visible:outline-2 focus-visible:outline-focus',
                view === item.value
                  ? 'border-line bg-surface-default text-content-primary'
                  : 'border-transparent text-content-secondary hover:text-content-primary',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-content-secondary"
          />
          <Input
            type="search"
            size="compact"
            className="pl-9"
            aria-label="기업명·포지션명 검색"
            placeholder="기업명·포지션명 검색"
            maxLength={100}
            value={filters.query}
            onChange={(event) => set('query', event.target.value)}
          />
        </div>
        <div className="w-40">
          <Select
            aria-label="직군"
            options={ROLE_OPTIONS}
            value={filters.role}
            onValueChange={(value) =>
              set('role', value as ApplicationFilters['role'])
            }
          />
        </div>
        {view === 'list' && (
          <div className="w-40">
            <Select
              aria-label="상태"
              options={getStatusOptions(statusCounts)}
              value={filters.status}
              onValueChange={(value) =>
                set('status', value as ApplicationFilters['status'])
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}
