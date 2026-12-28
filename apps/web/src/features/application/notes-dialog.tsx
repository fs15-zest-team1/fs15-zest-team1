'use client';

import { type ReactElement, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose } from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { Textarea } from '@/components/ui/textarea';
import { CLOSED_WHILE_OPEN, inputDialogClasses } from './dialog-layout';
import type { ActionResult } from './schedule-form-dialog';

export function NotesDialog({
  trigger,
  subtitle,
  notes,
  onSave,
  closed = false,
}: {
  trigger: ReactElement;
  subtitle: string;
  notes: string;
  onSave: (notes: string | null) => ActionResult;
  /** 종료 건은 열 수 없지만, 열어 둔 창은 사유와 입력을 남기려고 유지한다. */
  closed?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(notes);
  const [failure, setFailure] = useState<string>();
  const [pending, setPending] = useState(false);

  const notice = failure ?? (closed ? CLOSED_WHILE_OPEN : undefined);

  async function save() {
    setPending(true);
    setFailure(undefined);
    try {
      const message = await onSave(value.trim() || null);
      if (message) setFailure(message);
      else setOpen(false);
    } catch {
      setFailure('저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      setPending(false);
    }
  }

  if (closed && !open) return null;

  return (
    <Dialog
      trigger={trigger}
      title="지원 메모"
      description={subtitle}
      className={inputDialogClasses}
      dismissOnOutside={false}
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        if (next) {
          setValue(notes);
          setFailure(undefined);
        }
        setOpen(next);
      }}
      actions={
        <>
          <DialogClose asChild>
            <Button variant="secondary" disabled={pending}>
              취소
            </Button>
          </DialogClose>
          <Button
            loading={pending}
            disabled={closed}
            onClick={() => void save()}
          >
            저장
          </Button>
        </>
      }
    >
      {/* 저장 중에 고친 내용은 사라지므로 입력을 잠근다. */}
      <fieldset disabled={pending} className="contents">
        <div className="space-y-4">
          {notice && <InlineFeedback variant="error" title={notice} />}
          <FormField
            label="메모"
            description="지원 건마다 메모 하나를 저장해요."
          >
            <Textarea
              rows={6}
              className="h-40 min-h-40 rounded-control"
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
          </FormField>
        </div>
      </fieldset>
    </Dialog>
  );
}
