'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { CreateExperienceView } from '../_components/create-experience-view';

function NewExperienceRoute() {
  const searchParams = useSearchParams();
  const key = [
    searchParams.get('session') ?? '',
    searchParams.get('method') ?? 'manual',
    searchParams.get('review') ?? '0',
    searchParams.get('error') ?? '0',
    searchParams.get('interview') ?? 'default',
    searchParams.get('github') ?? 'input',
    searchParams.get('login') ?? 'github',
    searchParams.get('tagRecommend') ?? 'ok',
    searchParams.get('connectCoverLetterId') ?? '',
  ].join('-');

  return <CreateExperienceView key={key} />;
}

export default function NewExperiencePage() {
  return (
    <Suspense fallback={null}>
      <NewExperienceRoute />
    </Suspense>
  );
}
