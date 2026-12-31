'use client';

import { useSearchParams } from 'next/navigation';
import { ExperienceListView } from './experience-list-view';
import { SpecsListView } from './specs-list-view';

export function ExperiencesHomeView() {
  const searchParams = useSearchParams();
  return searchParams.get('tab') === 'specs' ? (
    <SpecsListView />
  ) : (
    <ExperienceListView />
  );
}
