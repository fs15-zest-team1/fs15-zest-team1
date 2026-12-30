'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { UnsavedGuard } from '@/components/unsaved-guard';
import type { CoverLetterFieldsFragment } from '@/gql/graphql';
import { cn } from '@/lib/cn';
import { failureMessage } from '@/lib/graphql-error';
import { QuestionDialog, type QuestionValues } from './question-dialog';

export type CoverLetterDraft = { content: string; includeSpaces: boolean };

export type CoverLetterScreenProps = {
  basePath: string;
  subtitle: string;
  closed: boolean;
  questions: readonly CoverLetterFieldsFragment[];
  /** 문항이 하나도 없으면 비어 있다. */
  current?: CoverLetterFieldsFragment;
  notice?: ReactNode;
  onSave: (id: string, draft: CoverLetterDraft) => Promise<unknown>;
  /** 저장하지 않은 본문이 있으면 새 문항으로 옮겨 가지 않는다. */
  onAdd: (values: QuestionValues, stay: boolean) => Promise<unknown>;
  onEdit: (id: string, values: QuestionValues) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
};

const textButtonClasses =
  'inline-flex cursor-pointer items-center gap-1.5 rounded-tight text-label hover:underline disabled:cursor-not-allowed disabled:text-action-disabled-foreground disabled:no-underline';
/** 서버의 글자 수 계산과 같은 방식이다. 이모지도 한 글자로 센다. */
function countCharacters(content: string, includeSpaces: boolean) {
  return Array.from(includeSpaces ? content : content.replace(/\s/g, ''))
    .length;
}

export function CoverLetterScreen({
  basePath,
  subtitle,
  closed,
  questions,
  current,
  notice,
  onSave,
  onAdd,
  onEdit,
  onDelete,
}: CoverLetterScreenProps) {
  // 고치기 전에는 비워 두고 저장된 값을 그대로 보여 준다.
  const [draft, setDraft] = useState<CoverLetterDraft>();
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();

  const visit = useRef(0);

  // 다른 문항으로 옮겨도 이 화면은 숨은 채 남으므로, 떠날 때 버린 글을 지운다.
  useEffect(
    () => () => {
      visit.current += 1;
      setDraft(undefined);
      setFailure(undefined);
    },
    [],
  );

  const saved = {
    content: current?.content ?? '',
    includeSpaces: current?.includeSpaces ?? true,
  };
  const { content, includeSpaces } = draft ?? saved;
  const dirty =
    content !== saved.content || includeSpaces !== saved.includeSpaces;
  // 저장이 끝나기 전에 나가면 마지막에 쓴 글이 남지 않을 수 있다.
  const unsaved = dirty || saving;
  const count = countCharacters(content, includeSpaces);
  const over = current ? count - current.charLimit : 0;

  async function save() {
    if (!current || !draft) return;
    const startedVisit = visit.current;
    setSaving(true);
    setFailure(undefined);
    try {
      await onSave(current.id, draft);
      // 저장하는 동안 더 쓴 내용이 있으면 남겨 둔다.
      setDraft((latest) => (latest === draft ? undefined : latest));
    } catch (error) {
      // 나가면서 버린 글이면 남겨 두었다고 안내하지 않는다.
      if (visit.current === startedVisit) setFailure(failureMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const addDialog = (trigger: 'button' | 'text') => (
    <QuestionDialog
      closed={closed}
      trigger={
        trigger === 'button' ? (
          <Button>문항 추가</Button>
        ) : (
          <button type="button" className={textButtonClasses}>
            문항 추가
            <Plus aria-hidden="true" className="size-4" />
          </button>
        )
      }
      onSubmit={(values) => onAdd(values, unsaved)}
    />
  );

  return (
    <UnsavedGuard dirty={unsaved}>
      <div className="space-y-4.5 px-4 pt-7.5 pb-6 md:px-content-gutter">
        <PageHeader
          className="border-b border-line pb-4.5"
          meta={<span className="text-content-secondary">{subtitle}</span>}
          title="자기소개서 작성"
          actions={
            current &&
            !closed && (
              <Button
                loading={saving}
                loadingLabel="저장 중…"
                disabled={!dirty}
                onClick={() => void save()}
              >
                저장
              </Button>
            )
          }
        />
        {notice}
        {closed && (
          <InlineFeedback
            title="종료된 지원 건이에요."
            description="자기소개서는 볼 수 있지만 작성하거나 수정할 수 없어요."
          />
        )}
        {failure && (
          <InlineFeedback
            variant="error"
            title={failure}
            description="작성한 내용은 그대로 두었어요."
          />
        )}
        {!current ? (
          <EmptyState
            title="아직 문항이 없어요"
            description={
              closed
                ? '종료된 지원 건이라 문항을 추가할 수 없어요.'
                : '지원서의 문항을 추가하고 답변을 작성해 보세요.'
            }
            actions={addDialog('button')}
          />
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-[10.5rem_minmax(0,1fr)]">
            <nav aria-label="문항 목록" className="min-w-0 space-y-3">
              <h2 className="text-heading-3">문항 {questions.length}개</h2>
              <ol className="space-y-3">
                {questions.map((question) => {
                  const selected = question.id === current.id;
                  return (
                    <li key={question.id}>
                      <Link
                        href={`${basePath}/${question.id}`}
                        aria-current={selected ? 'page' : undefined}
                        className={cn(
                          'block space-y-[5px] rounded-control px-[11px] py-2.5',
                          selected ? 'bg-brand-subtle' : 'bg-surface-page',
                        )}
                      >
                        <span
                          className={cn(
                            'block text-caption',
                            selected
                              ? 'text-brand-subtle-foreground'
                              : 'text-content-secondary',
                          )}
                        >
                          문항 {question.questionOrder}
                        </span>
                        <span className="line-clamp-2 text-label wrap-anywhere">
                          {question.questionText}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
              {addDialog('text')}
            </nav>
            <section aria-label="작성 영역" className="min-w-0 space-y-3">
              <h2 className="text-heading-3">작성 영역</h2>
              <div className="space-y-3.25 rounded-card border border-line-primary p-5 has-[textarea:focus]:border-focus has-[textarea:focus]:outline-2 has-[textarea:focus]:-outline-offset-2 has-[textarea:focus]:outline-focus">
                <div className="flex min-h-7 items-center justify-between gap-2.5">
                  <p className="text-label text-content-secondary">
                    문항 {current.questionOrder}
                  </p>
                  <div className="flex items-center gap-2.5">
                    <QuestionDialog
                      closed={closed}
                      trigger={
                        // 저장과 겹치면 늦게 온 응답이 고친 문항을 되돌린다.
                        <button
                          type="button"
                          className={textButtonClasses}
                          disabled={saving}
                        >
                          문항 수정
                        </button>
                      }
                      question={current}
                      onSubmit={(values) => onEdit(current.id, values)}
                      onDelete={() => onDelete(current.id)}
                    />
                    {!closed && (
                      <span role="status">
                        <Badge variant={dirty ? 'accent' : 'neutral'}>
                          {dirty ? '저장 전' : '저장됨'}
                        </Badge>
                      </span>
                    )}
                  </div>
                </div>
                <h3
                  id="cover-letter-question"
                  className="text-heading-3 whitespace-pre-wrap wrap-anywhere"
                >
                  {current.questionText}
                </h3>
                <div className="h-px bg-line" />
                {/* 초점 표시는 바깥 상자가 대신한다. */}
                <Textarea
                  aria-labelledby="cover-letter-question"
                  aria-describedby="cover-letter-count"
                  className="field-sizing-content min-h-80 resize-none rounded-none border-0 p-0 text-body focus:outline-none"
                  placeholder={closed ? undefined : '답변을 작성해 주세요.'}
                  readOnly={closed}
                  value={content}
                  onChange={(event) =>
                    setDraft({ content: event.target.value, includeSpaces })
                  }
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  id="cover-letter-count"
                  className={cn(
                    'text-label',
                    over > 0 && 'text-status-negative-strong',
                  )}
                >
                  {count.toLocaleString()}자 / 목표{' '}
                  {current.charLimit.toLocaleString()}자
                  {over > 0 && ` (${over.toLocaleString()}자 초과)`}
                </p>
                <div className="w-20">
                  <Select
                    aria-label="글자 수 집계 방식"
                    className="border-0 px-0 text-content-secondary"
                    disabled={closed}
                    options={[
                      { value: 'with', label: '공백 포함' },
                      { value: 'without', label: '공백 제외' },
                    ]}
                    value={includeSpaces ? 'with' : 'without'}
                    onValueChange={(value) =>
                      setDraft({ content, includeSpaces: value === 'with' })
                    }
                  />
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </UnsavedGuard>
  );
}
