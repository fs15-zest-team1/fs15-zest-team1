'use client';

import { useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { AlertDialog, AlertDialogAction } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

const UnsavedLeaveContext = createContext<((href: string) => void) | null>(
  null,
);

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
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  const requestLeave = useCallback(
    (href: string) => {
      if (!dirty) {
        router.push(href);
        return;
      }
      setPendingHref(href);
    },
    [dirty, router],
  );

  useEffect(() => {
    if (!dirty) return;

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = '';
    }

    function handleClick(event: MouseEvent) {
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

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('click', handleClick, true);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('click', handleClick, true);
    };
  }, [dirty]);

  return (
    <UnsavedLeaveContext.Provider value={requestLeave}>
      {children}
      <AlertDialog
        open={pendingHref != null}
        onOpenChange={(open) => {
          if (!open) setPendingHref(null);
        }}
        trigger={<span className="hidden" />}
        title="저장하지 않은 변경이 있어요"
        description="이 페이지를 나가면 작성 중인 내용이 사라질 수 있어요."
        actions={
          <AlertDialogAction asChild>
            <Button
              onClick={() => {
                if (pendingHref) router.push(pendingHref);
                setPendingHref(null);
              }}
            >
              나가기
            </Button>
          </AlertDialogAction>
        }
      />
    </UnsavedLeaveContext.Provider>
  );
}
