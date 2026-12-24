'use client';

import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction } from '@/components/ui/dialog';
import { ConfirmBody } from './confirm-body';
import { confirmDialogClasses } from './dialog-layout';

const MESSAGE =
  '연결된 개인 공고도 함께 삭제되고, 일정·자기소개서·면접 기록을 더 이상 볼 수 없어요. 삭제한 지원 건은 되돌릴 수 없어요.';

// 공용 Button에는 destructive variant가 없어 이 창에서만 색과 크기를 덮어쓴다.
const destructiveClasses =
  'w-36 px-0 py-0 [&>span]:h-12 [&>span]:rounded-[14px] [&>span]:bg-status-negative/12! [&>span]:text-status-negative-strong! [&:hover>span]:bg-status-negative/18! [&:active>span]:bg-status-negative/24!';

export function DeleteApplicationDialog({
  subtitle,
  onDelete,
}: {
  subtitle: string;
  onDelete: () => void;
}) {
  return (
    <AlertDialog
      trigger={
        <button
          type="button"
          className="inline-flex h-control-hit cursor-pointer items-center rounded-tight text-label text-brand-subtle-foreground hover:underline"
        >
          삭제
        </button>
      }
      title="이 지원 건을 삭제할까요?"
      description={`${subtitle}. ${MESSAGE}`}
      className={confirmDialogClasses}
      actions={
        <AlertDialogAction asChild>
          <Button className={destructiveClasses} onClick={onDelete}>
            삭제
          </Button>
        </AlertDialogAction>
      }
    >
      <ConfirmBody subtitle={subtitle} message={MESSAGE} />
    </AlertDialog>
  );
}
