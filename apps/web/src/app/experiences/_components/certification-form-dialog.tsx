'use client';

import { type FormEvent, type ReactElement, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose } from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { Input } from '@/components/ui/input';
import { failureMessage, fieldErrors } from '@/lib/graphql-error';
import {
  EMPTY_CERTIFICATION_DRAFT,
  type Certification,
  type CertificationDraft,
  certificationToDraft,
} from '../_lib/certification';
import { DateField } from './date-field';

const DATE_ORDER_ERROR = '만료일은 취득일 이후여야 해요.';
const HANDLED_FIELDS = [
  'name',
  'issuer',
  'scoreOrGrade',
  'acquiredAt',
  'expiresAt',
] as const;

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
  const [submitting, setSubmitting] = useState(false);
  const busy = pending || submitting;
  const [draft, setDraft] = useState<CertificationDraft>(
    certification
      ? certificationToDraft(certification)
      : EMPTY_CERTIFICATION_DRAFT,
  );
  const [nameError, setNameError] = useState<string | undefined>();
  const [issuerError, setIssuerError] = useState<string | undefined>();
  const [scoreOrGradeError, setScoreOrGradeError] = useState<
    string | undefined
  >();
  const [acquiredError, setAcquiredError] = useState<string | undefined>();
  const [expiresError, setExpiresError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | null>(null);

  function reset() {
    setDraft(
      certification
        ? certificationToDraft(certification)
        : EMPTY_CERTIFICATION_DRAFT,
    );
    setNameError(undefined);
    setIssuerError(undefined);
    setScoreOrGradeError(undefined);
    setAcquiredError(undefined);
    setExpiresError(undefined);
    setSubmitError(null);
  }

  function clearSubmitError() {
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
    setIssuerError(undefined);
    setScoreOrGradeError(undefined);
    setAcquiredError(undefined);
    setExpiresError(nextExpiresError);
    setSubmitError(null);
    if (nextNameError || nextExpiresError) return;

    setSubmitting(true);
    try {
      await onSubmit(draft);
      setOpen(false);
    } catch (error) {
      const fields = fieldErrors(error);
      setNameError(fields.name);
      setIssuerError(fields.issuer);
      setScoreOrGradeError(fields.scoreOrGrade);
      setAcquiredError(fields.acquiredAt);
      setExpiresError(fields.expiresAt);
      const leftover = Object.entries(fields)
        .filter(
          ([field]) =>
            !HANDLED_FIELDS.includes(field as (typeof HANDLED_FIELDS)[number]),
        )
        .map(([, message]) => message);
      if (leftover.length > 0) {
        setSubmitError([...new Set(leftover)].join(' '));
      } else if (Object.keys(fields).length === 0) {
        setSubmitError(failureMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      trigger={trigger}
      open={open}
      dismissOnEscape={!busy}
      dismissOnOutside={!busy}
      onOpenChange={(next) => {
        if (!next && busy) return;
        setOpen(next);
        if (next) reset();
      }}
      title={certification ? '스펙 수정' : '스펙 등록'}
      className="w-[520px]"
      actions={
        <>
          <DialogClose asChild>
            <Button variant="secondary" disabled={busy}>
              취소
            </Button>
          </DialogClose>
          <Button type="submit" form={formId} loading={busy}>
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
            disabled={busy}
            invalid={Boolean(nameError)}
            placeholder="시험·자격명을 입력해 주세요"
            onChange={(event) => {
              setDraft((current) => ({ ...current, name: event.target.value }));
              setNameError(undefined);
              clearSubmitError();
            }}
          />
        </FormField>
        <FormField label="발급 기관 (선택)" error={issuerError}>
          <Input
            value={draft.issuer}
            disabled={busy}
            invalid={Boolean(issuerError)}
            placeholder="발급 기관을 입력해 주세요"
            onChange={(event) => {
              setDraft((current) => ({
                ...current,
                issuer: event.target.value,
              }));
              setIssuerError(undefined);
              clearSubmitError();
            }}
          />
        </FormField>
        <FormField label="등급·점수 (선택)" error={scoreOrGradeError}>
          <Input
            value={draft.scoreOrGrade}
            disabled={busy}
            invalid={Boolean(scoreOrGradeError)}
            placeholder="등급 또는 점수를 입력해 주세요"
            onChange={(event) => {
              setDraft((current) => ({
                ...current,
                scoreOrGrade: event.target.value,
              }));
              setScoreOrGradeError(undefined);
              clearSubmitError();
            }}
          />
        </FormField>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <FormField label="취득일 (선택)" error={acquiredError}>
            <DateField
              value={draft.acquiredAt}
              disabled={busy}
              invalid={Boolean(acquiredError)}
              onChange={(acquiredAt) => {
                setDraft((current) => ({ ...current, acquiredAt }));
                setAcquiredError(undefined);
                setExpiresError(undefined);
                clearSubmitError();
              }}
            />
          </FormField>
          <FormField label="만료일 (선택)" error={expiresError}>
            <DateField
              value={draft.expiresAt}
              disabled={busy}
              invalid={Boolean(expiresError)}
              onChange={(expiresAt) => {
                setDraft((current) => ({ ...current, expiresAt }));
                setExpiresError(undefined);
                clearSubmitError();
              }}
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
