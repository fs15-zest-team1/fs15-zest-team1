import { Suspense, type ReactNode } from 'react';
import type { Metadata } from 'next';
import { Spinner } from '@/components/ui/spinner';
import { JobsShell } from './jobs-shell';

export const metadata: Metadata = { title: '채용 공고 · Zest' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Spinner label="채용 공고를 여는 중입니다." />}>
      <JobsShell>{children}</JobsShell>
    </Suspense>
  );
}
