'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction } from '@/components/ui/dialog';
type Exit = { back: true } | { href: string } | { resume: () => void };

function entryIndex(): number | undefined {
  return window.navigation?.currentEntry?.index ?? history.state?.zestJobIndex;
}

// Legacy popstate has no direction. Number same-document entries from the
// moment this page opens, including entries created before editing starts.
function trackLegacyEntries() {
  if (window.navigation?.currentEntry) return;
  const { pushState, replaceState } = history;
  const push: History['pushState'] = (state, title, url) =>
    pushState.call(
      history,
      { ...state, zestJobIndex: (entryIndex() ?? 0) + 1 },
      title,
      url,
    );
  const replace: History['replaceState'] = (state, title, url) =>
    replaceState.call(
      history,
      { ...state, zestJobIndex: entryIndex() ?? 0 },
      title,
      url,
    );
  replace(history.state, '');
  history.pushState = push;
  history.replaceState = replace;
  return () => {
    if (history.pushState === push) history.pushState = pushState;
    if (history.replaceState === replace) history.replaceState = replaceState;
  };
}

function guardHistory(requestExit: (resume: () => void) => void) {
  const reviewIndex = entryIndex() ?? 0;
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
    const index = entryIndex();
    if (index !== reviewIndex) {
      // An unmarked entry predates this page. Never push a duplicate review
      // entry here, which would truncate the user's forward history.
      pendingDelta = index === undefined ? -1 : index - reviewIndex;
      history.go(-pendingDelta);
      return;
    }
    if (!pendingDelta) return;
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
  useEffect(trackLegacyEntries, []);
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
