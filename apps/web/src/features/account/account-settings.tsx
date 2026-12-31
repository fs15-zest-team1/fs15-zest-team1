'use client';

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { Dialog } from '@/components/ui/dialog';
import { cn } from '@/lib/cn';
import { PrivacySettings } from './privacy-settings';
import { ProfileForm } from './profile-form';
import { useMe } from './use-me';

const TABS = ['프로필', '개인정보'] as const;
type Tab = (typeof TABS)[number];

const OpenSettingsContext = createContext<() => void>(() => {});

export const useOpenAccountSettings = () => useContext(OpenSettingsContext);

/**
 * 계정 메뉴는 사이드바와 모바일 서랍에 따로 있고, 화면 너비가 바뀌면 서랍이 닫힌다.
 * 입력 중인 설정 창이 함께 사라지지 않도록 메뉴 밖에 하나만 둔다.
 */
export function AccountSettingsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const openSettings = useCallback(() => setOpen(true), []);

  return (
    <OpenSettingsContext.Provider value={openSettings}>
      {children}
      <Dialog
        title="계정 설정"
        open={open}
        onOpenChange={setOpen}
        trigger={<span className="hidden" />}
        className="h-[560px] w-[720px] gap-0 p-0 [&>header]:border-b [&>header]:border-line [&>header]:px-6 [&>header]:py-2.5"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          focusAccountButton();
        }}
      >
        <SettingsContent onSaved={() => setOpen(false)} />
      </Dialog>
    </OpenSettingsContext.Provider>
  );
}

function SettingsContent({ onSaved }: { onSaved: () => void }) {
  const { me } = useMe();
  const [tab, setTab] = useState<Tab>('프로필');
  if (!me) return null;

  return (
    <div className="flex min-h-full flex-col sm:flex-row">
      <div
        role="group"
        aria-label="설정 메뉴"
        className="flex shrink-0 gap-1 bg-surface-page p-3 sm:w-45 sm:flex-col sm:pt-4"
      >
        {TABS.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={tab === name}
            onClick={() => setTab(name)}
            className={cn(
              'min-h-10 cursor-pointer rounded-control px-3 text-left text-label',
              tab === name
                ? 'bg-selection-subtle text-selection-foreground'
                : 'text-content-secondary hover:bg-surface-muted',
            )}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="min-w-0 flex-1 px-6 py-4.5 sm:px-7">
        <section hidden={tab !== '프로필'} className="space-y-3.5">
          <h3 className="text-heading-3">프로필</h3>
          <ProfileForm me={me} onSaved={onSaved} />
        </section>
        {tab === '개인정보' && <PrivacySettings me={me} />}
      </div>
    </div>
  );
}

function focusAccountButton() {
  const buttons = document.querySelectorAll<HTMLElement>(
    '[data-account-button]',
  );
  Array.from(buttons)
    .find((button) => button.checkVisibility())
    ?.focus();
}
