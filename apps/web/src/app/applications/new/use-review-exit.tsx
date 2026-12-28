'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction } from '@/components/ui/dialog';
type Exit = { back: true } | { href: string } | { resume: () => void };

function guardHistory(requestExit: (resume: () => void) => void) {
  const reviewIndex = window.navigation?.currentEntry?.index;
  const reviewUrl = location.href;
  const reviewState = history.state;
  let pendingDelta = 0;
  function interceptTraversal(event: NavigateEvent) {
    if (
      pendingDelta !== 0 ||
      event.navigationType !== 'traverse' ||
      !event.destination.sameDocument ||
      !event.cancelable
    )
      return;
    event.preventDefault();
    const key = event.destination.key;
    requestExit(() => {
      releaseHistory();
      window.navigation.traverseTo(key);
    });
  }
  function interceptHistory(event: PopStateEvent) {
    // popstate fires after traversal. Restore the review entry before the
    // App Router renders the destination, preserving the forward stack.
    event.stopImmediatePropagation();
    const index = window.navigation?.currentEntry?.index;
    if (reviewIndex !== undefined && index !== undefined) {
      if (index !== reviewIndex) {
        pendingDelta = index - reviewIndex;
        history.go(-pendingDelta);
        return;
      }
      if (!pendingDelta) return;
    } else {
      // Older browsers expose no entry index. Keep the destination directly
      // behind the restored review so confirmation can still reach it.
      history.pushState(reviewState, '', reviewUrl);
      pendingDelta = -1;
    }
    const delta = pendingDelta;
    pendingDelta = 0;
    requestExit(() => {
      releaseHistory();
      history.go(delta);
    });
  }
  function releaseHistory() {
    window.navigation?.removeEventListener('navigate', interceptTraversal);
    window.removeEventListener('popstate', interceptHistory, true);
  }
  window.navigation?.addEventListener('navigate', interceptTraversal);
  window.addEventListener('popstate', interceptHistory, true);
  return releaseHistory;
}

export function useReviewExit(
  reviewing: boolean,
  onDiscard: () => void,
  saving: boolean,
) {
  const router = useRouter();
  const [exit, setExit] = useState<Exit>();
  useEffect(() => {
    if (!reviewing) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    function intercept(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      )
        return;
      const link =
        event.target instanceof Element ? event.target.closest('a') : null;
      if (!link || link.target === '_blank' || link.origin !== location.origin)
        return;
      event.preventDefault();
      if (!saving) setExit({ href: link.pathname + link.search + link.hash });
    }
    const releaseHistory = guardHistory((resume) => {
      if (!saving) setExit({ resume });
    });
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', intercept, true);
    return () => {
      releaseHistory();
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', intercept, true);
    };
  }, [reviewing, saving]);

  return {
    ask: () => setExit({ back: true }),
    dialog: (
      <AlertDialog
        open={!!exit && reviewing && !saving}
        onOpenChange={(open) => {
          if (!open) setExit(undefined);
        }}
        trigger={
          <button hidden type="button">
            검수 종료
          </button>
        }
        title="검수를 중단할까요?"
        description="저장하지 않은 검수 내용이 사라집니다."
        cancelLabel="계속 검수하기"
        actions={
          <AlertDialogAction asChild>
            <Button
              onClick={() => {
                if (!exit) return;
                onDiscard();
                setExit(undefined);
                if ('href' in exit) router.push(exit.href);
                else if ('resume' in exit) exit.resume();
              }}
            >
              나가기
            </Button>
          </AlertDialogAction>
        }
      />
    ),
  };
}
