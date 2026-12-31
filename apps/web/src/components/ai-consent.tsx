'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AI_CONSENT_VERSION } from '@zest/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { graphql } from '@/gql';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { graphqlClient } from '@/lib/graphql-client';
import { errorCode, failureMessage } from '@/lib/graphql-error';
import { queryKeys } from '@/lib/query-keys';

const GrantAiConsentMutation = graphql(`
  mutation GrantAiConsent($version: String!) {
    grantAiConsent(version: $version) {
      id
    }
  }
`);

type Choice = 'agree' | 'manual' | 'close';
type Asker = { signal: AbortSignal; returnTo: Element | null };
type Waiting = Asker & { answer: (choice: Choice) => void };

export class AiConsentDeclinedError extends Error {
  constructor(readonly wantsManual: boolean) {
    super('AI 이용에 동의하지 않았어요.');
    this.name = 'AiConsentDeclinedError';
  }
}

const AskConsentContext = createContext<(asker: Asker) => Promise<Choice>>(
  async () => {
    throw new Error('AiConsentProvider 안에서 사용해 주세요.');
  },
);

function focusWhenEnabled(target: Element | null, tries = 30) {
  if (!(target instanceof HTMLElement) || !target.isConnected) return;
  if (!target.matches(':disabled')) return target.focus();
  if (tries > 0)
    requestAnimationFrame(() => focusWhenEnabled(target, tries - 1));
}

export function useWithAiConsent() {
  const askConsent = useContext(AskConsentContext);
  const screen = useRef(new AbortController());

  useEffect(() => {
    const controller = new AbortController();
    screen.current = controller;
    return () => controller.abort();
  }, []);

  return useCallback(
    async <T,>(request: () => Promise<T>): Promise<T> => {
      const { signal } = screen.current;
      const returnTo = document.activeElement;
      try {
        return await request();
      } catch (error) {
        if (errorCode(error) !== 'AI_CONSENT_REQUIRED') throw error;
      }
      const choice = await askConsent({ signal, returnTo });
      if (choice !== 'agree' || signal.aborted)
        throw new AiConsentDeclinedError(choice === 'manual');
      try {
        return await request();
      } finally {
        if (!signal.aborted && document.activeElement === document.body)
          focusWhenEnabled(returnTo);
      }
    },
    [askConsent],
  );
}

export function AiConsentProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const waiting = useRef<Waiting[]>([]);
  const focusTarget = useRef<Element | null>(null);

  const askConsent = useCallback(
    ({ signal, returnTo }: Asker) =>
      new Promise<Choice>((resolve) => {
        if (signal.aborted) return resolve('close');
        const leave = () => {
          waiting.current = waiting.current.filter((item) => item !== entry);
          if (!waiting.current.length) setOpen(false);
          resolve('close');
        };
        const entry: Waiting = {
          signal,
          returnTo,
          answer: (choice) => {
            signal.removeEventListener('abort', leave);
            resolve(choice);
          },
        };
        waiting.current.push(entry);
        signal.addEventListener('abort', leave, { once: true });
        setOpen(true);
      }),
    [],
  );
  const finish = useCallback((choice: Choice) => {
    setOpen(false);
    const asked = waiting.current.splice(0);
    focusTarget.current =
      choice === 'close' ? (asked[0]?.returnTo ?? null) : null;
    asked.forEach(({ answer }) => answer(choice));
  }, []);

  const { mutate, reset, error, isPending } = useMutation({
    mutationFn: () =>
      graphqlClient.request(GrantAiConsentMutation, {
        version: AI_CONSENT_VERSION,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.me });
      finish('agree');
    },
  });

  useEffect(() => {
    if (!open) return;
    const cancel = () => {
      reset();
      finish('close');
    };
    window.addEventListener('popstate', cancel);
    return () => window.removeEventListener('popstate', cancel);
  }, [open, finish, reset]);

  function decline(choice: Choice) {
    if (isPending) return;
    reset();
    finish(choice);
  }

  return (
    <AskConsentContext.Provider value={askConsent}>
      {children}
      <Dialog
        title="외부 AI 이용 동의"
        open={open}
        onOpenChange={() => decline('close')}
        trigger={<span className="hidden" />}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          focusWhenEnabled(focusTarget.current);
          focusTarget.current = null;
        }}
      >
        <div className="space-y-4.5">
          <div className="space-y-2.5 rounded-card bg-surface-page p-3.5">
            <h3 className="text-emphasis">AI 기능 이용에 필요한 정보</h3>
            <p className="text-body-small">
              경험 정리, 공고 분석, 자기소개서, 모의 면접 등에 외부 AI를
              이용해요.
              <br />
              이때 입력한 내용과 저장된 경험·공고·자기소개서 정보가 외부 AI
              서비스로 전송돼요.
            </p>
          </div>
          <p className="text-body-small text-content-secondary">
            개인정보나 회사·프로젝트 기밀처럼 외부에 공유하면 안 되는 정보는
            입력하지 마세요.
          </p>
          {error && (
            <InlineFeedback
              variant="error"
              title="동의를 저장하지 못했어요"
              description={failureMessage(
                error,
                '입력한 내용은 유지돼요. 잠시 후 다시 시도해 주세요.',
              )}
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <Button
              variant="secondary"
              disabled={isPending}
              onClick={() => decline('manual')}
            >
              동의 없이 직접 작성
            </Button>
            <Button
              loading={isPending}
              loadingLabel="저장 중…"
              onClick={() => mutate()}
            >
              동의하기
            </Button>
          </div>
          <p className="text-caption text-content-secondary">
            동의가 저장된 뒤에만 외부 AI를 호출해요. 내 계정에서 언제든 철회할
            수 있어요.
          </p>
        </div>
      </Dialog>
    </AskConsentContext.Provider>
  );
}
