'use client';

import { useQuery } from '@tanstack/react-query';
import { usePathname, useSearchParams } from 'next/navigation';
import { Breadcrumb } from '@/components/layout/breadcrumb';
import { ExperienceQuery } from '@/features/experience/queries';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { readExperience } from '../_lib/map';
import { parseMethod } from '../_lib/preview';

export function ExperiencesBreadcrumb() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const editId = pathname.endsWith('/edit')
    ? (pathname.split('/')[2] ?? '')
    : '';
  const experienceQuery = useQuery({
    queryKey: queryKeys.experience(editId),
    queryFn: ({ signal }) =>
      graphqlClient.request({
        document: ExperienceQuery,
        variables: { id: editId },
        signal,
      }),
    enabled: Boolean(editId),
  });

  if (pathname === '/experiences/new') {
    const method = parseMethod(searchParams.get('method'));
    const reviewing = searchParams.get('review') === '1';
    const current =
      method === 'interview' && !reviewing
        ? 'AI STAR 인터뷰'
        : method === 'github' && !reviewing
          ? 'GitHub 경험 추출'
          : '경험 등록';
    return (
      <Breadcrumb
        ancestors={[{ label: '내 경험', href: '/experiences' }]}
        current={current}
      />
    );
  }

  if (pathname === '/experiences' && searchParams.get('tab') === 'specs') {
    return (
      <Breadcrumb
        ancestors={[{ label: '내 경험', href: '/experiences' }]}
        current="내 스펙"
      />
    );
  }

  if (pathname.endsWith('/edit')) {
    const title = experienceQuery.data
      ? readExperience(experienceQuery.data.experience).title
      : '경험 상세';
    return (
      <Breadcrumb
        ancestors={[{ label: '내 경험', href: '/experiences' }]}
        current={title}
      />
    );
  }

  return null;
}
