'use client';

import { type ReactElement, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  Dialog,
  DialogClose,
} from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { ApplicationStatus } from '@/gql/graphql';
import { ConfirmBody } from './confirm-body';
import { confirmDialogClasses, inputDialogClasses } from './dialog-layout';
import type { ActionResult } from './schedule-form-dialog';
import { APPLICATION_STATUS_LABEL, isClosedStatus } from './status';

const CLOSE_MESSAGE =
  '종료하면 메모와 일정 등을 수정할 수 없어요. 직전 상태로 정정하면 다시 수정할 수 있어요.';

export type StatusChangeDialogProps = {
  trigger: ReactElement;
  /** 종료 확인 창의 '회사 · 직무'. */
  subtitle: string;
  currentStatus: ApplicationStatus;
  nextStatuses: readonly ApplicationStatus[];
  onTransition: (
    toStatus: ApplicationStatus,
    memo: string | null,
  ) => ActionResult;
};

export function StatusChangeDialog({
  trigger,
  subtitle,
  currentStatus,
  nextStatuses,
  onTransition,
}: StatusChangeDialogProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [toStatus, setToStatus] = useState('');
  const [memo, setMemo] = useState('');
  const [failure, setFailure] = useState<string>();
  const [pending, setPending] = useState(false);
  // 종료 상태에서는 직전 상태로의 정정만 가능하다.
  const correcting = isClosedStatus(currentStatus);
  // 열어 둔 사이 상태가 바뀌면 고를 수 없게 된 선택은 비운 것으로 본다.
  const target = nextStatuses.find((status) => status === toStatus) ?? '';

  const confirmLabel = correcting ? '정정' : '변경';

  async function submit() {
    if (!target) return;
    setPending(true);
    setFailure(undefined);
    try {
      const message = await onTransition(target, memo.trim() || null);
      if (message) setFailure(message);
      else setOpen(false);
    } catch {
      setFailure(
        '변경 결과를 확인하지 못했어요. 화면을 새로고침해 현재 상태를 확인해 주세요.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      trigger={trigger}
      title={correcting ? '상태 정정' : '상태 변경'}
      description={`현재 상태: ${APPLICATION_STATUS_LABEL[currentStatus]}`}
      className={inputDialogClasses}
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        if (next) {
          setToStatus(correcting ? (nextStatuses[0] ?? '') : '');
          setMemo('');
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
          {target && isClosedStatus(target) ? (
            <AlertDialog
              trigger={<Button loading={pending}>{confirmLabel}</Button>}
              title={`'${APPLICATION_STATUS_LABEL[target]}' 상태로 종료할까요?`}
              description={`${subtitle}. ${CLOSE_MESSAGE}`}
              className={confirmDialogClasses}
              actions={
                <AlertDialogAction asChild>
                  <Button onClick={() => void submit()}>
                    종료 상태로 변경
                  </Button>
                </AlertDialogAction>
              }
            >
              <ConfirmBody subtitle={subtitle} message={CLOSE_MESSAGE} />
            </AlertDialog>
          ) : (
            <Button
              disabled={!target}
              loading={pending}
              onClick={() => void submit()}
            >
              {confirmLabel}
            </Button>
          )}
        </>
      }
    >
      {/* 저장 중에 고친 내용은 사라지므로 입력을 잠근다. */}
      <fieldset disabled={pending} className="contents">
        <div className="space-y-4">
          {failure && <InlineFeedback variant="error" title={failure} />}
          <FormField
            id={`${id}-status`}
            label={correcting ? '되돌릴 상태' : '변경할 상태'}
            description={
              correcting ? '종료 직전 상태로만 되돌릴 수 있어요.' : undefined
            }
          >
            <Select
              options={nextStatuses.map((status) => ({
                value: status,
                label: APPLICATION_STATUS_LABEL[status],
              }))}
              value={target}
              onValueChange={setToStatus}
            />
          </FormField>
          <FormField
            label="이력 메모 (선택)"
            description="상태 이력에 함께 남아요. 나중에 수정할 수 없어요."
          >
            <Textarea
              rows={3}
              className="h-24 min-h-24 rounded-control"
              value={memo}
              onChange={(event) => setMemo(event.target.value)}
            />
          </FormField>
        </div>
      </fieldset>
    </Dialog>
  );
}
