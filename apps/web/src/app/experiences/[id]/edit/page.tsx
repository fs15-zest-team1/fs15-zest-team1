'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { EditExperienceView } from '../../_components/edit-experience-view';

function EditExperienceRoute() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const key = [
    params.id,
    searchParams.get('error') ?? '0',
    searchParams.get('ongoing') ?? '0',
    searchParams.get('tagRecommend') ?? 'ok',
  ].join('-');

  return <EditExperienceView key={key} />;
}

export default function EditExperiencePage() {
  return (
    <Suspense fallback={null}>
      <EditExperienceRoute />
    </Suspense>
  );
}
