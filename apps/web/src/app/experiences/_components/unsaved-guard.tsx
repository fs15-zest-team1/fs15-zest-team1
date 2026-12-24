'use client';

import { useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AlertDialog, AlertDialogAction } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

const UnsavedLeaveContext = createContext<((href: string) => void) | null>(
  null,
);

const UNSAVED_GUARD_KEY = 'expUnsavedGuard';

function currentHref() {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

function hasGuardState() {
  return Boolean(
    window.history.state &&
    typeof window.history.state === 'object' &&
    UNSAVED_GUARD_KEY in window.history.state,
  );
}

function pushGuardState() {
  const state =
    window.history.state && typeof window.history.state === 'object'
      ? { ...window.history.state, [UNSAVED_GUARD_KEY]: true }
      : { [UNSAVED_GUARD_KEY]: true };
  window.history.pushState(state, '', currentHref());
}

// Replaces the guard entry on intentional leave so it does not linger in history.
export function useLeave() {
  const router = useRouter();
  return useCallback(
    (href: string) => {
      if (hasGuardState()) router.replace(href);
      else router.push(href);
    },
    [router],
  );
}

export function useRequestLeave() {
  const requestLeave = useContext(UnsavedLeaveContext);
  if (!requestLeave) {
    throw new Error('UnsavedGuard가 필요합니다.');
  }
  return requestLeave;
}

export function UnsavedGuard({
  dirty,
  children,
}: {
  dirty: boolean;
  children?: ReactNode;
}) {
  const leave = useLeave();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [pendingBack, setPendingBack] = useState(false);
  const allowLeaveRef = useRef(false);
  const dirtyRef = useRef(dirty);

  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  const requestLeave = useCallback(
    (href: string) => {
      if (!dirty) {
        leave(href);
        return;
      }
      setPendingHref(href);
    },
    [dirty, leave],
  );

  useEffect(() => {
    if (!dirty) return;

    allowLeaveRef.current = false;
    if (!hasGuardState()) pushGuardState();

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = '';
    }

    function handleClick(event: MouseEvent) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
        return;
      }
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest('a');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#') || anchor.target === '_blank') return;
      if (!href.startsWith('/')) return;
      event.preventDefault();
      event.stopPropagation();
      setPendingHref(href);
    }

    function handlePopState() {
      if (allowLeaveRef.current || !dirtyRef.current) return;
      pushGuardState();
      setPendingBack(true);
    }

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('click', handleClick, true);
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('click', handleClick, true);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [dirty]);

  useEffect(() => {
    if (dirty || allowLeaveRef.current) return;
    if (!hasGuardState()) return;
    window.history.back();
  }, [dirty]);

  function closeDialog() {
    setPendingHref(null);
    setPendingBack(false);
  }

  function confirmLeave() {
    const href = pendingHref;
    const goBack = pendingBack;
    closeDialog();
    if (href) {
      allowLeaveRef.current = true;
      leave(href);
      return;
    }
    if (goBack) {
      allowLeaveRef.current = true;
      window.history.go(-2);
    }
  }

  return (
    <UnsavedLeaveContext.Provider value={requestLeave}>
      {children}
      <AlertDialog
        open={pendingHref != null || pendingBack}
        onOpenChange={(open) => {
          if (!open) closeDialog();
        }}
        trigger={<span className="hidden" />}
        title="저장하지 않은 변경이 있어요"
        description="이 페이지를 나가면 작성 중인 내용이 사라질 수 있어요."
        actions={
          <AlertDialogAction asChild>
            <Button onClick={confirmLeave}>나가기</Button>
          </AlertDialogAction>
        }
      />
    </UnsavedLeaveContext.Provider>
  );
}
