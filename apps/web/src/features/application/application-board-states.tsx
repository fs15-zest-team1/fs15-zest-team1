import { BriefcaseBusiness, Plus, Star } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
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
    icon: <Plus />,
    title: '개인 공고 등록',
    href: '/applications/new',
    description: '찾아둔 공고를 링크나 본문으로 등록해 보세요.',
  },
  {
    icon: <Star />,
    title: '경험 등록',
    href: '/experiences/new',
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
      <Button disabled leadingIcon={<BriefcaseBusiness />}>
        공고 탐색 (준비 중)
      </Button>
      <ul className="mt-4 grid w-full gap-3 border-t border-line pt-4 text-left sm:grid-cols-2">
        {startingPoints.map((item) => (
          <li key={item.title}>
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
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ApplicationNoResults({ action }: { action?: ReactNode }) {
  return (
    <EmptyState
      title="조건에 맞는 지원 건이 없어요"
      description="검색어나 필터를 바꿔 보세요."
      actions={action}
    />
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
