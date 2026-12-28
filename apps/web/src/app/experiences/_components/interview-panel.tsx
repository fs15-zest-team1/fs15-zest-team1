'use client';

import { useMutation } from '@tanstack/react-query';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { useMe } from '@/features/account/use-me';
import { ChatStarInterviewMutation } from '@/features/experience/mutations';
import { errorCode } from '@/features/experience/graphql-error';
import { useFragment as readFragment } from '@/gql/fragment-masking';
import { TagFieldsFragment } from '@/features/experience/fragments';
import type { ChatStarInterviewMutation as ChatStarInterviewResult } from '@/gql/graphql';
import { graphqlClient } from '@/lib/graphql-client';
import { buildNewExperienceHref } from '../_lib/format';
import { EMPTY_DRAFT } from '../_lib/mock-data';
import { parseInterviewPreview } from '../_lib/preview';
import { useExperienceStore } from '../_lib/store';
import type { ExperienceDraft } from '../_lib/types';
import { UnsavedGuard } from './unsaved-guard';

const OPENING_QUESTION =
  '어떤 프로젝트에서 어떤 문제를 발견했나요? 경험의 배경을 먼저 알려 주세요.';

type InterviewMessage = { role: 'ai' | 'user'; text: string };
type ChatInput = {
  messages: { role: 'ASSISTANT' | 'USER'; content: string }[];
  forceGenerateDraft?: boolean;
};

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

function toChatMessages(messages: InterviewMessage[]) {
  return messages.map((message) => ({
    role: message.role === 'user' ? ('USER' as const) : ('ASSISTANT' as const),
    content: message.text,
  }));
}

export function InterviewPanel() {
  const searchParams = useSearchParams();
  const preview = parseInterviewPreview(searchParams.get('interview'));
  const [answer, setAnswer] = useState('');
  const [messages, setMessages] = useState<InterviewMessage[]>([
    { role: 'ai', text: OPENING_QUESTION },
  ]);
  const [status, setStatus] = useState(preview);
  const dirty = answer.trim().length > 0 || messages.length > 1;

  return (
    <UnsavedGuard dirty={dirty}>
      <InterviewPanelContent
        answer={answer}
        messages={messages}
        preview={preview}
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
  preview,
  status,
  onAnswerChange,
  onMessagesChange,
  onStatusChange,
}: {
  answer: string;
  messages: InterviewMessage[];
  preview: ReturnType<typeof parseInterviewPreview>;
  status: ReturnType<typeof parseInterviewPreview>;
  onAnswerChange: (value: string) => void;
  onMessagesChange: (messages: InterviewMessage[]) => void;
  onStatusChange: (status: ReturnType<typeof parseInterviewPreview>) => void;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setDraft } = useExperienceStore();
  const { me } = useMe();
  const nickname = me?.nickname?.trim() || '나';
  const previewMode = preview !== 'default';
  const [pendingInput, setPendingInput] = useState<ChatInput | null>(null);
  const [pendingMessages, setPendingMessages] = useState<
    InterviewMessage[] | null
  >(null);

  const chatMutation = useMutation({
    mutationFn: (input: ChatInput) =>
      graphqlClient.request(ChatStarInterviewMutation, { input }),
  });

  useEffect(() => {
    if (previewMode) return;
    let cancelled = false;
    void graphqlClient
      .request(ChatStarInterviewMutation, { input: { messages: [] } })
      .then((result) => {
        if (cancelled) return;
        const question = result.chatStarInterview.nextQuestion;
        if (question) {
          onMessagesChange([{ role: 'ai', text: question }]);
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        onStatusChange(
          errorCode(error) === 'AI_QUOTA_EXCEEDED' ? 'quota' : 'error',
        );
      });
    return () => {
      cancelled = true;
    };
  }, [onMessagesChange, onStatusChange, previewMode]);

  const badge = useMemo(() => {
    if (status === 'error')
      return { label: 'AI 질문 실패', variant: 'warning' as const };
    if (status === 'loading')
      return { label: '응답 대기 중', variant: 'warning' as const };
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

  function applyCompleteDraft(
    draft: NonNullable<ChatStarInterviewResult['chatStarInterview']['draft']>,
    extractionToken: string,
    suggestedTagIds: string[],
  ) {
    const nextDraft: ExperienceDraft = {
      ...EMPTY_DRAFT,
      title: draft.title,
      roleTitle: draft.roleTitle ?? '',
      toolsAndSkillsText: draft.toolsAndSkills.join(', '),
      situation: draft.situation,
      task: draft.task,
      action: draft.action,
      result: draft.result,
      sourceType: 'INTERVIEW_CHAT',
      tagIds: suggestedTagIds,
      aiSuggestedTagIds: suggestedTagIds,
      extractionToken,
    };
    setDraft(nextDraft);
    router.push(
      buildNewExperienceHref(searchParams, {
        method: 'interview',
        review: '1',
      }),
    );
  }

  async function sendChat(input: ChatInput, nextMessages: InterviewMessage[]) {
    onStatusChange('loading');
    setPendingInput(input);
    setPendingMessages(nextMessages);
    try {
      const result = await chatMutation.mutateAsync(input);
      const payload = result.chatStarInterview;
      if (payload.isComplete && payload.draft && payload.extractionToken) {
        const suggestedTagIds = payload.suggestedTags.map(
          (tag) => readFragment(TagFieldsFragment, tag).id,
        );
        applyCompleteDraft(
          payload.draft,
          payload.extractionToken,
          suggestedTagIds,
        );
        return;
      }
      if (!payload.nextQuestion) {
        onStatusChange('error');
        return;
      }
      onMessagesChange([
        ...nextMessages,
        { role: 'ai', text: payload.nextQuestion },
      ]);
      onAnswerChange('');
      setPendingInput(null);
      setPendingMessages(null);
      onStatusChange('default');
    } catch (error) {
      onStatusChange(
        errorCode(error) === 'AI_QUOTA_EXCEEDED' ? 'quota' : 'error',
      );
    }
  }

  function sendAnswer() {
    if (!answer.trim() || status === 'quota' || status === 'loading') return;
    if (status === 'error') return;
    const nextMessages = [
      ...messages,
      { role: 'user' as const, text: answer.trim() },
    ];
    if (previewMode) {
      onMessagesChange(nextMessages);
      onAnswerChange('');
      return;
    }
    void sendChat({ messages: toChatMessages(nextMessages) }, nextMessages);
  }

  function retry() {
    if (previewMode) {
      onStatusChange('loading');
      window.setTimeout(() => onStatusChange('default'), 800);
      return;
    }
    if (pendingInput && pendingMessages) {
      void sendChat(pendingInput, pendingMessages);
      return;
    }
    onStatusChange('loading');
    void graphqlClient
      .request(ChatStarInterviewMutation, { input: { messages: [] } })
      .then((result) => {
        const question = result.chatStarInterview.nextQuestion;
        if (question) onMessagesChange([{ role: 'ai', text: question }]);
        onStatusChange('default');
      })
      .catch((error: unknown) => {
        onStatusChange(
          errorCode(error) === 'AI_QUOTA_EXCEEDED' ? 'quota' : 'error',
        );
      });
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="AI STAR 인터뷰"
        description="경험 등록 · 대화로 STAR 초안 만들기"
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
                  nickname.slice(0, 1)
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
                {message.role === 'user'
                  ? `${nickname} · 답변`
                  : 'AI STAR 인터뷰'}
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
            <Button className="self-start" onClick={retry}>
              재시도
            </Button>
          </>
        )}
        {status === 'loading' && (
          <>
            <InlineFeedback
              variant="warning"
              title="질문을 만들고 있어요"
              description="이전 대화와 작성 중인 답변은 그대로 유지돼요."
            />
            <Button className="self-start" loading loadingLabel="응답 대기 중">
              응답 대기 중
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
