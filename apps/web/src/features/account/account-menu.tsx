'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { SidebarAccount } from '@/components/layout/sidebar-account';
import { Dialog } from '@/components/ui/dialog';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { logout } from '@/lib/session';
import { ProfileForm } from './profile-form';
import { MeQuery } from './queries';

const itemClasses =
  'flex min-h-[38px] w-full cursor-pointer items-center rounded-control px-2.5 text-left text-label hover:bg-surface-muted focus-visible:outline-offset-[-2px] disabled:cursor-wait';

export function AccountMenu() {
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const { data, isPending } = useQuery({
    queryKey: queryKeys.me,
    queryFn: ({ signal }) =>
      graphqlClient.request({ document: MeQuery, signal }),
  });
  const me = data?.me;

  useEffect(() => {
    if (!menuOpen) return;
    const closeOutside = ({ target }: PointerEvent) => {
      if (!containerRef.current?.contains(target as Node)) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [menuOpen]);

  function openMenu() {
    setFailed(false);
    setMenuOpen((open) => !open);
  }

  async function handleLogout() {
    setLeaving(true);
    setFailed(false);
    try {
      await logout();
    } catch {
      setFailed(true);
      setLeaving(false);
    }
  }

  return (
    <div
      ref={containerRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setMenuOpen(false);
      }}
      onBlur={({ currentTarget, relatedTarget }) => {
        if (relatedTarget && !currentTarget.contains(relatedTarget))
          setMenuOpen(false);
      }}
    >
      {menuOpen && (
        <div
          id={menuId}
          className="absolute inset-x-0 bottom-full z-10 mb-4 rounded-card border border-line-primary bg-surface-default p-2 shadow-md"
        >
          {me && (
            <p
              className="truncate px-2.5 py-2 text-caption text-content-secondary"
              title={me.email}
            >
              {me.email}
            </p>
          )}
          {me && (
            <button
              type="button"
              className={itemClasses}
              onClick={() => {
                setMenuOpen(false);
                setSettingsOpen(true);
              }}
            >
              계정 설정
            </button>
          )}
          <div className="border-line not-first:mt-0.5 not-first:border-t not-first:pt-0.5">
            <button
              type="button"
              className={itemClasses}
              disabled={leaving}
              onClick={() => void handleLogout()}
            >
              {leaving ? '로그아웃 중…' : '로그아웃'}
            </button>
          </div>
          {failed && (
            <p
              role="alert"
              className="px-2.5 py-1 text-caption text-status-negative-strong"
            >
              로그아웃하지 못했어요. 다시 시도해 주세요.
            </p>
          )}
        </div>
      )}
      <Dialog
        title="계정 설정"
        open={settingsOpen}
        // 계정 버튼은 설정 창이 아니라 메뉴를 연다. 창을 닫으면 초점이 이 버튼으로 돌아온다.
        onOpenChange={(open) => (open ? openMenu() : setSettingsOpen(false))}
        trigger={
          <SidebarAccount
            name={me?.nickname ?? '내 계정'}
            caption={isPending ? '불러오는 중' : '내 계정'}
            aria-haspopup={undefined}
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? menuId : undefined}
          />
        }
      >
        {me && <ProfileForm me={me} onSaved={() => setSettingsOpen(false)} />}
      </Dialog>
    </div>
  );
}
