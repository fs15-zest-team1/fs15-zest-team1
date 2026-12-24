import { BriefcaseBusiness, ChevronRight, Plus, Star } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ErrorState } from '@/components/ui/error-state';
import { BOARD_COLUMNS } from './status';

export function ApplicationBoardLoading() {
  return (
    <div role="status">
      <span className="sr-only">지원 목록을 불러오는 중</span>
      <div
        aria-hidden="true"
        className="grid grid-cols-[repeat(5,minmax(11rem,1fr))] gap-3 overflow-x-auto motion-safe:animate-pulse"
      >
        {BOARD_COLUMNS.map((column) => (
          <div
            key={column.id}
            className="flex min-h-56 flex-col gap-2 rounded-card bg-surface-page p-2"
          >
            <div className="h-6 w-20 rounded-tight bg-surface-muted" />
            <div className="h-24 rounded-card bg-surface-muted" />
            <div className="h-24 rounded-card bg-surface-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}

const startingPoints = [
  {
    href: '/applications/new',
    icon: <Plus />,
    title: '개인 공고 등록',
    description: '찾아둔 공고를 링크나 본문으로 등록해 보세요.',
  },
  {
    href: '/experiences/new',
    icon: <Star />,
    title: '경험 등록',
    description: '분석·자기소개서에 쓸 경험을 정리하세요.',
  },
];

export function ApplicationBoardEmpty() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 py-12 text-center">
      <span className="flex size-14 items-center justify-center rounded-card bg-brand-subtle">
        <Image src="/brand/zest-symbol.svg" alt="" width={28} height={28} />
      </span>
      <div className="space-y-2">
        <h2 className="text-page-title">첫 지원을 준비해 볼까요?</h2>
        <p className="text-body-small text-content-secondary">
          관심 공고를 추가하면 지원 일정과 준비 자료를 한곳에서 관리할 수
          있어요.
        </p>
      </div>
      <Link
        href="/jobs"
        className="inline-flex h-control items-center gap-2 rounded-control bg-action-primary px-4 text-label text-action-foreground hover:bg-action-primary-hover active:bg-action-primary-pressed"
      >
        <BriefcaseBusiness aria-hidden="true" className="size-button-icon" />
        공고 탐색
      </Link>
      <ul className="mt-4 grid w-full gap-3 border-t border-line pt-4 text-left sm:grid-cols-2">
        {startingPoints.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="flex items-center gap-3 rounded-card p-3 hover:bg-surface-page"
            >
              <span aria-hidden="true" className="shrink-0 [&>svg]:size-5">
                {item.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-label">{item.title}</span>
                <span className="block text-caption text-content-secondary">
                  {item.description}
                </span>
              </span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ApplicationBoardError({ action }: { action?: ReactNode }) {
  return (
    <ErrorState
      title="지원 목록을 불러오지 못했어요"
      description="잠시 후 다시 시도해 주세요."
      actions={action}
    />
  );
}
