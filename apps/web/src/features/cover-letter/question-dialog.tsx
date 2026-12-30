'use client';

import { type FormEvent, type ReactElement, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, Dialog } from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { failureMessage } from '@/lib/graphql-error';

export type QuestionValues = { questionText: string; charLimit: number };

export type QuestionDialogProps = {
  /** 종료된 지원 건. 열어 둔 창은 쓰던 내용을 볼 수 있게 남긴다. */
  closed: boolean;
  trigger: ReactElement;
  /** 없으면 추가, 있으면 수정. */
  question?: QuestionValues;
  onSubmit: (values: QuestionValues) => Promise<unknown>;
  onDelete?: () => Promise<unknown>;
};

const DEFAULT_CHAR_LIMIT = 700;
// 서버의 정수 칸에 담을 수 있는 가장 큰 값
const MAX_CHAR_LIMIT = 2147483647;

export function QuestionDialog({
  closed,
  trigger,
  question,
  onSubmit,
  onDelete,
}: QuestionDialogProps) {
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [limit, setLimit] = useState('');
  const [errors, setErrors] = useState<{ text?: string; limit?: string }>({});
  const [failure, setFailure] = useState<string>();
  const [pending, setPending] = useState(false);

  async function run(action: () => Promise<unknown>, fallback?: string) {
    setPending(true);
    setFailure(undefined);
    try {
      await action();
      setOpen(false);
    } catch (error) {
      setFailure(failureMessage(error, fallback));
    } finally {
      setPending(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const questionText = text.trim();
    const charLimit = Number(limit);
    const next = {
      text: questionText ? undefined : '문항을 입력해 주세요.',
      limit:
        Number.isInteger(charLimit) &&
        charLimit >= 1 &&
        charLimit <= MAX_CHAR_LIMIT
          ? undefined
          : '목표 글자 수를 1 이상의 숫자로 입력해 주세요.',
    };
    setErrors(next);
    if (next.text || next.limit) return;
    void run(() => onSubmit({ questionText, charLimit }));
  }

  if (closed && !open) return null;

  return (
    <Dialog
      trigger={trigger}
      title={question ? '문항 수정' : '문항 추가'}
      dismissOnOutside={false}
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        // 열 때마다 저장된 값에서 다시 시작한다.
        if (next) {
          setText(question?.questionText ?? '');
          setLimit(String(question?.charLimit ?? DEFAULT_CHAR_LIMIT));
          setErrors({});
          setFailure(undefined);
        }
        setOpen(next);
      }}
      actions={
        <>
          {onDelete && (
            <div className="mr-auto">
              <AlertDialog
                trigger={
                  <Button
                    variant="tertiary"
                    className="[&>span]:text-brand-subtle-foreground"
                    disabled={pending || closed}
                  >
                    문항 삭제
                  </Button>
                }
                title="이 문항을 삭제할까요?"
                description="작성한 본문도 함께 삭제되고 되돌릴 수 없어요."
                actions={
                  <AlertDialogAction asChild>
                    <Button
                      onClick={() =>
                        void run(
                          onDelete,
                          '삭제하지 못했어요. 잠시 후 다시 시도해 주세요.',
                        )
                      }
                    >
                      삭제
                    </Button>
                  </AlertDialogAction>
                }
              />
            </div>
          )}
          <Button
            variant="secondary"
            disabled={pending}
            onClick={() => setOpen(false)}
          >
            취소
          </Button>
          <Button
            type="submit"
            form={formId}
            loading={pending}
            disabled={closed}
          >
            {question ? '저장' : '추가'}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit}>
        {/* 저장 중에 고친 내용은 사라지므로 입력을 잠근다. */}
        <fieldset disabled={pending} className="space-y-4 p-0.5">
          {failure && <InlineFeedback variant="error" title={failure} />}
          <FormField label="문항" required error={errors.text}>
            <Textarea
              rows={3}
              value={text}
              placeholder="예: 지원 동기와 직무 적합성을 설명해 주세요."
              onChange={(event) => setText(event.target.value)}
            />
          </FormField>
          <FormField
            label="목표 글자 수"
            required
            error={errors.limit}
            description="목표를 넘어도 저장할 수 있어요."
          >
            <Input
              type="number"
              min={1}
              value={limit}
              onChange={(event) => setLimit(event.target.value)}
            />
          </FormField>
        </fieldset>
      </form>
    </Dialog>
  );
}
