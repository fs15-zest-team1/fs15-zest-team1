'use client';

import { type FormEvent, type ReactElement, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { AlertDialog, AlertDialogAction, Dialog } from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { CreateScheduleInput, UpdateScheduleInput } from '@/gql/graphql';
import { DatePicker } from './date-picker';
import { CLOSED_WHILE_OPEN } from './dialog-layout';
import type { ApplicationScheduleData } from './detail-types';
import {
  type ScheduleFormErrors,
  type ScheduleFormValues,
  toCreateInput,
  toFormValues,
  toUpdateInput,
  validateSchedule,
} from './schedule-form';
import { SCHEDULE_TYPE_LABEL } from './schedule-type';

/** 실패하면 화면에 보일 안내 문구를 돌려준다. 성공하면 아무것도 돌려주지 않는다. */
export type ActionResult = Promise<string | void>;

export type ScheduleActions = {
  onCreate: (input: CreateScheduleInput) => ActionResult;
  onUpdate: (id: string, input: UpdateScheduleInput) => ActionResult;
  onDelete: (id: string) => ActionResult;
};

const typeOptions = Object.entries(SCHEDULE_TYPE_LABEL).map(
  ([value, label]) => ({ value, label }),
);

export type ScheduleFormDialogProps = ScheduleActions & {
  trigger: ReactElement;
  /** 없으면 등록, 있으면 편집. */
  schedule?: ApplicationScheduleData;
  subtitle: string;
  todayKey: string;
  /** 종료 건은 열 수 없지만, 열어 둔 창은 사유와 입력을 남기려고 유지한다. */
  closed?: boolean;
};

export function ScheduleFormDialog({
  trigger,
  schedule,
  subtitle,
  todayKey,
  closed = false,
  onCreate,
  onUpdate,
  onDelete,
}: ScheduleFormDialogProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(() => toFormValues(schedule));
  const [errors, setErrors] = useState<ScheduleFormErrors>({});
  const [failure, setFailure] = useState<string>();
  const [pending, setPending] = useState(false);

  const set = <K extends keyof ScheduleFormValues>(
    key: K,
    value: ScheduleFormValues[K],
  ) => setValues((current) => ({ ...current, [key]: value }));

  async function run(action: () => ActionResult) {
    setPending(true);
    setFailure(undefined);
    try {
      const message = await action();
      if (message) setFailure(message);
      else setOpen(false);
    } catch {
      setFailure('처리하지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      setPending(false);
    }
  }

  const notice = failure ?? (closed ? CLOSED_WHILE_OPEN : undefined);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (closed) return;
    const next = validateSchedule(values);
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    void run(() =>
      schedule
        ? onUpdate(schedule.id, toUpdateInput(values, schedule))
        : onCreate(toCreateInput(values)),
    );
  }

  if (closed && !open) return null;

  return (
    <Dialog
      trigger={trigger}
      title={schedule ? '전형 일정 편집' : '전형 일정 등록'}
      description={subtitle}
      size="wide"
      className="[&_header>div]:space-y-1 [&_header>div]:py-0 [&>footer]:gap-2 [&>header>button]:mt-0"
      dismissOnOutside={false}
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        // 열 때마다 저장된 값에서 다시 시작한다.
        if (next) {
          setValues(toFormValues(schedule));
          setErrors({});
          setFailure(undefined);
        }
        setOpen(next);
      }}
      actions={
        <>
          {schedule && (
            <div className="mr-auto -ml-5">
              <AlertDialog
                trigger={
                  <Button
                    variant="tertiary"
                    className="[&>span]:text-brand-subtle-foreground"
                    disabled={pending || closed}
                  >
                    일정 삭제
                  </Button>
                }
                title="이 일정을 삭제할까요?"
                description={`'${schedule.title}' 일정은 삭제하면 되돌릴 수 없어요.`}
                actions={
                  <AlertDialogAction asChild>
                    <Button
                      // 확인 창을 연 사이 지원 건이 종료되면 지울 수 없다.
                      disabled={closed}
                      onClick={() => void run(() => onDelete(schedule.id))}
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
            form={`${id}-form`}
            loading={pending}
            disabled={closed}
          >
            저장
          </Button>
        </>
      }
    >
      <form
        id={`${id}-form`}
        noValidate
        onSubmit={submit}
        className="grid gap-x-6 gap-y-4 border-t border-line px-0.5 pt-4 md:grid-cols-[minmax(0,1fr)_21.5rem]"
      >
        {/* 저장 중에 고친 내용은 사라지므로 입력을 잠근다. */}
        <fieldset disabled={pending} className="contents">
          {notice && (
            <InlineFeedback
              variant="error"
              title={notice}
              className="md:col-span-2"
            />
          )}
          <div className="min-w-0 space-y-2.5">
            <FormField label="일정 유형" required error={errors.scheduleType}>
              <Select
                options={typeOptions}
                value={values.scheduleType}
                onValueChange={(value) =>
                  set(
                    'scheduleType',
                    value as ScheduleFormValues['scheduleType'],
                  )
                }
              />
            </FormField>
            <FormField label="일정 이름" required error={errors.title}>
              <Input
                size="compact"
                value={values.title}
                onChange={(event) => set('title', event.target.value)}
              />
            </FormField>
            <div className="grid gap-3 sm:grid-cols-[11rem_minmax(0,1fr)]">
              <FormField label="시간" error={errors.time}>
                <Input
                  size="compact"
                  type="time"
                  value={values.time}
                  disabled={!values.date}
                  onChange={(event) => set('time', event.target.value)}
                />
              </FormField>
              <FormField label="장소·링크" error={errors.locationOrLink}>
                <Input
                  size="compact"
                  value={values.locationOrLink}
                  onChange={(event) =>
                    set('locationOrLink', event.target.value)
                  }
                />
              </FormField>
            </div>
            <FormField label="메모">
              <Textarea
                rows={1}
                className="h-10 min-h-10 rounded-control py-2"
                value={values.memo}
                onChange={(event) => set('memo', event.target.value)}
              />
            </FormField>
            {schedule && (
              <Checkbox
                label="완료한 일정"
                checked={values.isCompleted}
                onChange={(event) => set('isCompleted', event.target.checked)}
              />
            )}
            <p className="text-body-small text-content-secondary">
              날짜가 확정되지 않은 일정은 임의의 날짜에 표시되지 않아요.
            </p>
          </div>
          <div className="min-w-0 space-y-2">
            <label htmlFor={`${id}-date`} className="block text-label">
              날짜
            </label>
            <DatePicker
              id={`${id}-date`}
              value={values.date}
              todayKey={todayKey}
              onChange={(date) =>
                setValues((current) => ({
                  ...current,
                  date,
                  time: date ? current.time : '',
                }))
              }
            />
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
