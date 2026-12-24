'use client';

import { useState } from 'react';
import { ApplicationBoard } from '@/features/application/application-board';
import {
  type ApplicationView,
  EMPTY_FILTERS,
} from '@/features/application/application-filters';
import { ApplicationRows } from '@/features/application/application-rows';
import { ApplicationToolbar } from '@/features/application/application-toolbar';
import type { ApplicationCardData } from '@/features/application/types';

/** 화면 확인용. 검색·필터는 API가 처리하므로 여기서는 입력만 된다. */
export function PreviewOverview({
  applications,
  today,
  initialView,
}: {
  applications: readonly ApplicationCardData[];
  today: string;
  initialView: ApplicationView;
}) {
  const [view, setView] = useState(initialView);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const Results = view === 'board' ? ApplicationBoard : ApplicationRows;

  return (
    <div className="space-y-4">
      <ApplicationToolbar
        view={view}
        onViewChange={setView}
        filters={filters}
        onFiltersChange={setFilters}
        count={applications.length}
      />
      <Results applications={applications} today={today} />
    </div>
  );
}
