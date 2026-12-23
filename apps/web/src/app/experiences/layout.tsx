import type { ReactNode } from 'react';
import { ExperiencesShell } from './_components/experiences-shell';
import { ExperienceStoreProvider } from './_lib/store';

export default function ExperiencesLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ExperienceStoreProvider>
      <ExperiencesShell>{children}</ExperiencesShell>
    </ExperienceStoreProvider>
  );
}
