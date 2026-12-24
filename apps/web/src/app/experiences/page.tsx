import { Suspense } from 'react';
import { ExperienceListView } from './_components/experience-list-view';

export default function ExperiencesPage() {
  return (
    <Suspense fallback={null}>
      <ExperienceListView />
    </Suspense>
  );
}
