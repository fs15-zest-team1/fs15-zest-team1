'use client';

import { type ReactElement, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { formatKstDate, formatKstTime, toKstDateKey, weekdayOf } from './date';
import { downloadScheduleFile } from './export-schedule';

export type ExportableSchedule = {
  id: string;
  title: string;
  companyName: string;
  /** 확정 일시 (ISO 8601). 미정 일정은 내보낼 수 없다. */
  scheduledAt: string;
  locationOrLink?: string | null;
};

/** 일정 파일 내보내기(SCR-APP-006). */
export function ScheduleExportDialog({
  schedule,
  trigger,
}: {
  schedule: ExportableSchedule;
  trigger: ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const { id, title, companyName, scheduledAt, locationOrLink } = schedule;
  const when = `${formatKstDate(scheduledAt)} (${weekdayOf(toKstDateKey(scheduledAt))}) ${formatKstTime(scheduledAt)}`;

  async function download() {
    setPending(true);
    setFailed(false);
    try {
      await downloadScheduleFile(id);
      setOpen(false);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      trigger={trigger}
      title="일정 내보내기"
      description="선택한 일정을 .ics 파일로 다운로드해 개인 캘린더에서 열 수 있어요."
      className="w-[560px] [&_header>div]:space-y-1 [&_header>div]:py-0 [&>header>button]:mt-0"
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        if (next) setFailed(false);
        setOpen(next);
      }}
      actions={
        <>
          <Button
            variant="secondary"
            disabled={pending}
            onClick={() => setOpen(false)}
          >
            {failed ? '일정으로 돌아가기' : '취소'}
          </Button>
          <Button loading={pending} onClick={() => void download()}>
            {failed ? '다시 시도' : '.ics 다운로드'}
          </Button>
        </>
      }
    >
      <div className="space-y-3.5">
        <div className="space-y-1.5 rounded-control bg-surface-page p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-emphasis break-words">{title}</p>
            <Badge size="small">.ics</Badge>
          </div>
          <p className="text-body-small break-words text-content-secondary">
            {[companyName, when, locationOrLink].filter(Boolean).join(' · ')}
          </p>
        </div>
        <p className="text-body-small">
          일시가 확정되지 않은 일정은 내보낼 수 없어요.
        </p>
        {failed && (
          <InlineFeedback
            variant="error"
            title="일정 파일을 만들지 못했어요"
            description="등록한 일정은 그대로예요. 내보내기를 다시 시도할 수 있어요."
          />
        )}
      </div>
    </Dialog>
  );
}
