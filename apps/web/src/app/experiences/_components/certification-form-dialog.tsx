'use client';

import { type FormEvent, type ReactElement, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose } from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { Input } from '@/components/ui/input';
import {
  failureMessage,
  fieldErrors,
} from '@/features/experience/graphql-error';
import {
  EMPTY_CERTIFICATION_DRAFT,
  type Certification,
  type CertificationDraft,
  certificationToDraft,
} from '../_lib/certification';
import { DateField } from './date-field';

const DATE_ORDER_ERROR = '만료일은 취득일 이후여야 해요.';

export function CertificationFormDialog({
  trigger,
  certification,
  pending,
  onSubmit,
}: {
  trigger: ReactElement;
  certification?: Certification;
  pending: boolean;
  onSubmit: (draft: CertificationDraft) => Promise<void>;
}) {
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<CertificationDraft>(
    certification
      ? certificationToDraft(certification)
      : EMPTY_CERTIFICATION_DRAFT,
  );
  const [nameError, setNameError] = useState<string | undefined>();
  const [expiresError, setExpiresError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | null>(null);

  function reset() {
    setDraft(
      certification
        ? certificationToDraft(certification)
        : EMPTY_CERTIFICATION_DRAFT,
    );
    setNameError(undefined);
    setExpiresError(undefined);
    setSubmitError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const nextNameError = draft.name.trim()
      ? undefined
      : '시험·자격명을 입력해 주세요.';
    const nextExpiresError =
      draft.acquiredAt && draft.expiresAt && draft.acquiredAt > draft.expiresAt
        ? DATE_ORDER_ERROR
        : undefined;
    setNameError(nextNameError);
    setExpiresError(nextExpiresError);
    setSubmitError(null);
    if (nextNameError || nextExpiresError) return;

    try {
      await onSubmit(draft);
      setOpen(false);
    } catch (error) {
      const fields = fieldErrors(error);
      if (fields.name) setNameError(fields.name);
      if (fields.expiresAt) setExpiresError(fields.expiresAt);
      if (!fields.name && !fields.expiresAt) {
        setSubmitError(failureMessage(error));
      }
    }
  }

  return (
    <Dialog
      trigger={trigger}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) reset();
      }}
      title={certification ? '스펙 수정' : '스펙 등록'}
      className="w-[520px]"
      actions={
        <>
          <DialogClose asChild>
            <Button variant="secondary" disabled={pending}>
              취소
            </Button>
          </DialogClose>
          <Button type="submit" form={formId} loading={pending}>
            저장
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="flex flex-col gap-3"
        onSubmit={(event) => void handleSubmit(event)}
      >
        <FormField label="시험·자격명" required error={nameError}>
          <Input
            value={draft.name}
            disabled={pending}
            invalid={Boolean(nameError)}
            placeholder="시험·자격명을 입력해 주세요"
            onChange={(event) =>
              setDraft((current) => ({ ...current, name: event.target.value }))
            }
          />
        </FormField>
        <FormField label="발급 기관 (선택)">
          <Input
            value={draft.issuer}
            disabled={pending}
            placeholder="발급 기관을 입력해 주세요"
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                issuer: event.target.value,
              }))
            }
          />
        </FormField>
        <FormField label="등급·점수 (선택)">
          <Input
            value={draft.scoreOrGrade}
            disabled={pending}
            placeholder="등급 또는 점수를 입력해 주세요"
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                scoreOrGrade: event.target.value,
              }))
            }
          />
        </FormField>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <FormField label="취득일 (선택)">
            <DateField
              value={draft.acquiredAt}
              disabled={pending}
              onChange={(acquiredAt) =>
                setDraft((current) => ({ ...current, acquiredAt }))
              }
            />
          </FormField>
          <FormField label="만료일 (선택)" error={expiresError}>
            <DateField
              value={draft.expiresAt}
              disabled={pending}
              invalid={Boolean(expiresError)}
              onChange={(expiresAt) =>
                setDraft((current) => ({ ...current, expiresAt }))
              }
            />
          </FormField>
        </div>
        <p className="text-caption text-content-secondary">
          만료일을 비워 두면 만료일 없음으로 등록돼요.
        </p>
        {submitError && <InlineFeedback variant="error" title={submitError} />}
      </form>
    </Dialog>
  );
}
