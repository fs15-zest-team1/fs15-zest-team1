'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { AlertDialog, AlertDialogAction } from '@/components/ui/dialog';
import { JobContentInput } from './job-content-input';
import { ReviewForm } from './review-form';
import { emptyDraft, reviewedJob, roles, type Draft } from './job-draft';
import {
  extractExample,
  mockParseMaxCharacters,
  parseExample,
} from './mock-job';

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

export function JobRegistration() {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>();
  const [notice, setNotice] = useState('');
  const [exit, setExit] = useState<Exit>();
  const [saved, setSaved] = useState<ReturnType<typeof reviewedJob>>();
  const [version, setVersion] = useState(0);
  const saveStarted = useRef(false);
  const heading = useRef<HTMLDivElement>(null);
  const parsing = useMutation({
    mutationFn: ({ text, url }: { text: string; url?: string }) =>
      parseExample(text, url),
    retry: false,
    onSuccess: ({ draft: result, invalidDeadline }) => {
      setNotice(
        invalidDeadline
          ? '원문에서 마감 일시를 확인하지 못해 비워 두었어요. 필요하면 직접 입력해 주세요.'
          : !result.companyName && !result.positionTitle
            ? '기업명과 포지션을 찾지 못했어요. 원문을 확인하고 직접 입력해 주세요.'
            : '',
      );
      setDraft(result);
    },
    onError: (_, input) => {
      setNotice(
        '분석을 완료하지 못했어요. 원문은 유지했습니다. 직접 입력하거나 다시 시도해 주세요.',
      );
      setDraft(emptyDraft(input.text, input.url));
    },
  });
  const reviewing = Boolean(draft);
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
      setExit({ href: link.pathname + link.search + link.hash });
    }
    const releaseHistory = guardHistory((resume) => setExit({ resume }));
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', intercept, true);
    return () => {
      releaseHistory();
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', intercept, true);
    };
  }, [reviewing]);
  function top() {
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.closest('main')?.scrollTo(0, 0);
    });
  }
  function save() {
    if (!draft || saveStarted.current) return;
    saveStarted.current = true;
    try {
      const job = reviewedJob(draft);
      sessionStorage.setItem(
        'zest:dev:review:' + crypto.randomUUID(),
        JSON.stringify(job),
      );
      setSaved(job);
      setDraft(undefined);
      setNotice('');
      top();
    } catch {
      saveStarted.current = false;
      setNotice(
        '저장할 수 없어요. 입력 내용과 브라우저 저장 권한을 확인해 주세요.',
      );
      top();
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-6">
      <div ref={heading} tabIndex={-1} className="outline-none">
        <PageHeader
          title={saved ? '검수 완료' : draft ? '공고 검수' : '공고 등록'}
          description={
            saved
              ? '모의 저장한 공고 정보를 확인하세요.'
              : draft
                ? '원문과 비교해 누락되거나 잘못된 정보를 수정해 주세요.'
                : '채용 공고를 불러오거나 본문을 직접 입력해 주세요.'
          }
          meta={
            <span className="rounded-control bg-brand-subtle px-2 py-1 text-brand-subtle-foreground">
              개발용 미리보기
            </span>
          }
        />
      </div>
      <p className="text-body-small text-content-secondary">
        이 화면은 실제 AI 호출 없이 동작합니다. 저장한 공고는 이 탭에만 남고
        지원함과 일정에는 반영되지 않습니다.
      </p>
      {!saved && (
        <div
          hidden={reviewing}
          className="mx-auto max-w-3xl rounded-panel border border-line bg-surface-default p-5 md:p-7"
        >
          <fieldset disabled={parsing.isPending} className="min-w-0">
            <JobContentInput
              key={version}
              maxCharacters={mockParseMaxCharacters}
              parsing={parsing.isPending}
              extractText={extractExample}
              onManual={(text, url) => {
                setDraft(emptyDraft(text, url));
                setNotice('');
                top();
              }}
              onContinue={(text, url) => {
                setNotice('');
                parsing.mutate({ text, url }, { onSettled: top });
              }}
            />
          </fieldset>
          {parsing.isPending && <p role="status">공고를 분석하고 있습니다…</p>}
        </div>
      )}
      {notice && <InlineFeedback variant="warning" title={notice} />}
      {draft && (
        <ReviewForm
          draft={draft}
          onChange={setDraft}
          onSave={save}
          onBack={() => setExit({ back: true })}
        />
      )}
      {saved && (
        <section className="mx-auto max-w-2xl space-y-4 rounded-panel border border-line p-6">
          <h2 className="flex items-center gap-2 text-heading-2 wrap-anywhere">
            <CheckCircle2 className="shrink-0 text-growth-foreground" />
            {saved.companyName} · {saved.positionTitle}
          </h2>
          <p>
            {roles[saved.roleCategory]} ·{' '}
            {saved.deadlineAt
              ? new Date(saved.deadlineAt).toLocaleString('ko-KR') + ' 마감'
              : '마감일 미정'}
          </p>
          <p className="text-body-small text-content-secondary">
            요구 기술 {saved.requiredSkills.length}개 · 주요 업무{' '}
            {saved.mainTasks.length}개 · 자격 요건 {saved.qualifications.length}
            개 · 우대 사항 {saved.preferredQualifications.length}개
          </p>
          <Button
            trailingIcon={<ArrowRight />}
            onClick={() => {
              saveStarted.current = false;
              setSaved(undefined);
              setVersion((v) => v + 1);
              top();
            }}
          >
            다른 공고 등록
          </Button>
        </section>
      )}
      <AlertDialog
        open={!!exit}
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
                setDraft(undefined);
                setNotice('');
                setExit(undefined);
                if ('href' in exit) router.push(exit.href);
                else if ('resume' in exit) exit.resume();
                else top();
              }}
            >
              나가기
            </Button>
          </AlertDialogAction>
        }
      />
    </div>
  );
}
