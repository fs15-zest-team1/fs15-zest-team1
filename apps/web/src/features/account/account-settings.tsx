'use client';

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { Dialog } from '@/components/ui/dialog';
import { ProfileForm } from './profile-form';
import { useMe } from './use-me';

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
  return me && <ProfileForm me={me} onSaved={onSaved} />;
}

function focusAccountButton() {
  const buttons = document.querySelectorAll<HTMLElement>(
    '[data-account-button]',
  );
  Array.from(buttons)
    .find((button) => button.checkVisibility())
    ?.focus();
}
