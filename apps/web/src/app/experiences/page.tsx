import { Suspense } from 'react';
import { ExperiencesHomeView } from './_components/experiences-home-view';

export default function ExperiencesPage() {
  return (
    <Suspense fallback={null}>
      <ExperiencesHomeView />
    </Suspense>
  );
}
