'use client';

import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { buildNewExperienceHref } from '../_lib/format';
import { EMPTY_DRAFT, INTERVIEW_REVIEW_DRAFT } from '../_lib/mock-data';
import { parseInterviewPreview } from '../_lib/preview';
import { useExperienceStore } from '../_lib/store';
import type { ExperienceDraft } from '../_lib/types';
import { UnsavedGuard } from './unsaved-guard';

const INITIAL_MESSAGES = [
  {
    role: 'ai' as const,
    text: '어떤 프로젝트에서 어떤 문제를 발견했나요? 경험의 배경을 먼저 알려 주세요.',
  },
  {
    role: 'user' as const,
    text: '팀 프로젝트에서 공통 컴포넌트의 검토 기준을 정리했어요. 리뷰 때 버튼과 입력창의 일부 상태가 누락되는 문제를 발견했습니다.',
  },
  {
    role: 'ai' as const,
    text: '누락을 줄이기 위해 본인이 팀과 합의하거나 바꾼 기준은 무엇이었나요?',
  },
];

type InterviewMessage = { role: 'ai' | 'user'; text: string };

function buildManualFallbackDraft(
  messages: InterviewMessage[],
  answer: string,
): ExperienceDraft {
  const answers = [
    ...messages
      .filter((message) => message.role === 'user')
      .map((message) => message.text),
    answer.trim(),
  ].filter(Boolean);

  return {
    ...EMPTY_DRAFT,
    situation: answers.join('\n\n'),
    sourceType: 'MANUAL',
  };
}

export function InterviewPanel() {
  const searchParams = useSearchParams();
  const preview = parseInterviewPreview(searchParams.get('interview'));
  const [answer, setAnswer] = useState(
    '리뷰에서 확인할 버튼·입력창 상태를 팀과 합의하고, 체크 기준을 문서로 정리했어요.',
  );
  const [messages, setMessages] =
    useState<InterviewMessage[]>(INITIAL_MESSAGES);
  const [status, setStatus] = useState(preview);
  const dirty = answer.trim().length > 0;

  return (
    <UnsavedGuard dirty={dirty}>
      <InterviewPanelContent
        answer={answer}
        messages={messages}
        status={status}
        onAnswerChange={setAnswer}
        onMessagesChange={setMessages}
        onStatusChange={setStatus}
      />
    </UnsavedGuard>
  );
}

function InterviewPanelContent({
  answer,
  messages,
  status,
  onAnswerChange,
  onMessagesChange,
  onStatusChange,
}: {
  answer: string;
  messages: InterviewMessage[];
  status: ReturnType<typeof parseInterviewPreview>;
  onAnswerChange: (value: string) => void;
  onMessagesChange: (messages: InterviewMessage[]) => void;
  onStatusChange: (status: ReturnType<typeof parseInterviewPreview>) => void;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setDraft } = useExperienceStore();

  const badge = useMemo(() => {
    if (status === 'error')
      return { label: 'AI 질문 실패', variant: 'warning' as const };
    if (status === 'loading')
      return { label: '재시도 중', variant: 'warning' as const };
    if (status === 'quota')
      return { label: '이용 한도 초과', variant: 'warning' as const };
    return { label: '진행 중', variant: 'growth' as const };
  }, [status]);

  function goManual() {
    setDraft(buildManualFallbackDraft(messages, answer));
    router.push(
      buildNewExperienceHref(searchParams, {
        method: 'manual',
        review: '1',
      }),
    );
  }

  function sendAnswer() {
    if (!answer.trim() || status === 'quota' || status === 'loading') return;
    if (status === 'error') return;
    const nextMessages = [
      ...messages,
      { role: 'user' as const, text: answer.trim() },
    ];
    onMessagesChange(nextMessages);
    onAnswerChange('');
    if (nextMessages.filter((item) => item.role === 'user').length >= 2) {
      setDraft(INTERVIEW_REVIEW_DRAFT);
      router.push(
        buildNewExperienceHref(searchParams, {
          method: 'interview',
          review: '1',
        }),
      );
      return;
    }
    onMessagesChange([
      ...nextMessages,
      {
        role: 'ai',
        text: '그 기준으로 실제 리뷰에서 확인한 결과는 무엇이었나요?',
      },
    ]);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="AI STAR 인터뷰"
        description="경험 등록 · 컴포넌트 검토 기준 정리"
        descriptionSize="small"
        actions={
          <Button variant="secondary" onClick={goManual}>
            직접 작성으로 전환
          </Button>
        }
      />
      <div className="h-px bg-line" />
      <div className="mx-auto flex w-full max-w-[840px] flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-heading-3">경험 정리 대화</h2>
          <Badge variant={badge.variant}>{badge.label}</Badge>
        </div>
        {messages.map((message, index) => (
          <div
            key={`${message.role}-${index}`}
            className={
              message.role === 'user'
                ? 'flex flex-col items-end gap-1.5 pl-16'
                : 'flex flex-col items-start gap-1.5'
            }
          >
            <div className="flex items-center gap-2">
              <span
                className={
                  message.role === 'user'
                    ? 'flex size-7 items-center justify-center rounded-control bg-brand-subtle text-label text-brand-subtle-foreground'
                    : 'flex size-7 items-center justify-center rounded-control bg-surface-page'
                }
              >
                {message.role === 'user' ? (
                  '서'
                ) : (
                  <Image
                    src="/brand/zest-symbol.svg"
                    alt=""
                    width={17}
                    height={17}
                  />
                )}
              </span>
              <p className="text-label">
                {message.role === 'user' ? '서지안 · 답변' : 'AI STAR 인터뷰'}
              </p>
            </div>
            <div
              className={
                message.role === 'user'
                  ? 'max-w-[724px] rounded-card bg-brand-subtle px-4 py-3 text-body'
                  : 'max-w-[760px] rounded-card bg-surface-page px-4 py-3 text-body'
              }
            >
              {message.text}
            </div>
          </div>
        ))}
        <div className="rounded-control border border-control-boundary bg-surface-default p-3 focus-within:border-focus focus-within:outline-solid focus-within:outline-2 focus-within:outline-offset-[-2px] focus-within:outline-focus">
          <label htmlFor="interview-answer" className="text-label">
            답변 작성
          </label>
          <textarea
            id="interview-answer"
            rows={3}
            value={answer}
            disabled={status === 'quota'}
            onChange={(event) => onAnswerChange(event.target.value)}
            className="mt-2 w-full resize-y bg-transparent text-body outline-none disabled:text-action-disabled-foreground"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-caption text-content-secondary">
              답변이 충분하면 검수할 수 있는 STAR 초안을 만들어요.
            </p>
            <Button
              onClick={sendAnswer}
              disabled={
                !answer.trim() ||
                status === 'quota' ||
                status === 'error' ||
                status === 'loading'
              }
            >
              답변 전송
            </Button>
          </div>
        </div>
        {status === 'error' && (
          <>
            <InlineFeedback
              variant="warning"
              title="추가 질문을 만들지 못했어요"
              description="질문과 기존 답변, 아직 보내지 못한 답변을 유지했어요. 같은 요청을 다시 시도할 수 있어요."
            />
            <Button
              className="self-start"
              onClick={() => {
                onStatusChange('loading');
                window.setTimeout(() => onStatusChange('default'), 800);
              }}
            >
              재시도
            </Button>
          </>
        )}
        {status === 'loading' && (
          <>
            <InlineFeedback
              variant="warning"
              title="질문을 다시 만들고 있어요"
              description="이전 대화와 작성 중인 답변은 그대로 유지돼요."
            />
            <Button className="self-start" loading loadingLabel="재시도 중">
              재시도 중
            </Button>
          </>
        )}
        {status === 'quota' && (
          <InlineFeedback
            variant="warning"
            title="오늘의 AI 이용 한도를 모두 사용했어요"
            description="내일 00:00 (KST)에 초기화돼요. 기존 답변은 유지돼요."
            actions={
              <button
                type="button"
                className="text-label text-brand-subtle-foreground"
                onClick={goManual}
              >
                직접 작성으로 전환 →
              </button>
            }
          />
        )}
      </div>
    </div>
  );
}
