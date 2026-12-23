import { Suspense, type ReactNode } from 'react';
import { ExperiencesShell } from './_components/experiences-shell';
import { ExperienceStoreProvider } from './_lib/store';

export default function ExperiencesLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ExperienceStoreProvider>
      <Suspense fallback={null}>
        <ExperiencesShell>{children}</ExperiencesShell>
      </Suspense>
    </ExperienceStoreProvider>
  );
}
