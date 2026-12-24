import type { ReactNode } from 'react';
import { AppShell } from './app-shell';
import {
  memberNavigationItems,
  type MemberNavigationId,
} from './member-navigation';
import { MemberSidebar } from './member-sidebar';

export type MemberShellProps = {
  activeItemId: MemberNavigationId;
  account?: ReactNode;
  breadcrumb?: ReactNode;
  children: ReactNode;
  contentClassName?: string;
};

export function MemberShell({
  activeItemId,
  account,
  breadcrumb,
  children,
  contentClassName,
}: MemberShellProps) {
  return (
    <AppShell
      variant="member"
      sidebar={
        <MemberSidebar
          brandHref="/applications"
          items={memberNavigationItems}
          activeItemId={activeItemId}
          account={account}
        />
      }
      breadcrumb={breadcrumb}
      contentClassName={contentClassName}
    >
      {children}
    </AppShell>
  );
}
