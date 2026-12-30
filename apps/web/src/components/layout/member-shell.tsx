import type { ReactNode } from 'react';
import { AccountMenu } from '@/features/account/account-menu';
import { AccountSettingsProvider } from '@/features/account/account-settings';
import { AiConsentProvider } from '@/features/account/ai-consent';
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
  account = <AccountMenu />,
  breadcrumb,
  children,
  contentClassName,
}: MemberShellProps) {
  return (
    <AccountSettingsProvider>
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
        <AiConsentProvider>{children}</AiConsentProvider>
      </AppShell>
    </AccountSettingsProvider>
  );
}
