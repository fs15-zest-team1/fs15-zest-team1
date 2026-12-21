import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { LayoutExamples } from './layout-examples';

export default function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV !== 'development') notFound();

  return (
    <Suspense fallback={null}>
      <LayoutExamples searchParams={searchParams} />
    </Suspense>
  );
}
