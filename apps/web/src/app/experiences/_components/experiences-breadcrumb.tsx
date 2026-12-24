'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Breadcrumb } from '@/components/layout/breadcrumb';
import { parseMethod } from '../_lib/preview';
import { useExperienceStore } from '../_lib/store';

export function ExperiencesBreadcrumb() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { getExperience } = useExperienceStore();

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

  if (pathname.endsWith('/edit')) {
    const id = pathname.split('/')[2] ?? '';
    return (
      <Breadcrumb
        ancestors={[{ label: '내 경험', href: '/experiences' }]}
        current={getExperience(id)?.title ?? '경험 상세'}
      />
    );
  }

  return null;
}
