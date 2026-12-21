import type { ReactNode } from 'react';

export type NavigationItem = {
  id: string;
  label: string;
  href: string;
  icon?: ReactNode;
};
