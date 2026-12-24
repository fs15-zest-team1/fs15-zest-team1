'use client';

import {
  ArrowRight,
  ChevronRight,
  FileText,
  MessageCircle,
  Plus,
  Search,
} from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Breadcrumb } from '@/components/layout/breadcrumb';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import type { ApplicationStatus } from '@/gql/graphql';
import { cn } from '@/lib/cn';
import {
  formatKstMonthDay,
  formatKstTime,
  toKstDateKey,
  weekdayOf,
} from './date';
import { DeleteApplicationDialog } from './delete-application-dialog';
import type {
  ApplicationDetailData,
  JobSummary,
  PreparationItem,
  PreparationSummary,
} from './detail-types';
import { NotesDialog } from './notes-dialog';
import { PendingLink } from './pending-link';
import {
  type ActionResult,
  type ScheduleActions,
  ScheduleFormDialog,
} from './schedule-form-dialog';
import { toDatedDetailSchedules } from './schedule-groups';
import { APPLICATION_STATUS_LABEL } from './status';
import { StatusChangeDialog } from './status-change-dialog';
import { getNextStatuses } from './status-transitions';

export type ApplicationDetailProps = ScheduleActions & {
  application: ApplicationDetailData;
  job: JobSummary;
  preparation: PreparationSummary;
  /** 기준 시각 (ISO 8601). */
  today: string;
  onTransition: (
    toStatus: ApplicationStatus,
    memo: string | null,
  ) => ActionResult;
  onSaveNotes: (notes: string | null) => ActionResult;
  /** 삭제 API가 없으면 생략한다. */
  onDeleteApplication?: () => void;
  /** 공고·자소서·갭 분석·면접 화면이 아직 없는 실제 경로에서 켠다. */
  pendingLinks?: boolean;
};

const linkClasses =
  'inline-flex items-center gap-1.5 rounded-tight text-label hover:underline';

function SectionHeader({
  id,
  title,
  action,
}: {
  id: string;
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-7 items-center justify-between gap-2">
      <h2 id={id} className="text-heading-2">
        {title}
      </h2>
      {action}
    </div>
  );
}

function PreparationCard({
  icon,
  title,
  item,
  href,
  iconClassName,
}: {
  icon: ReactNode;
  title: string;
  item: PreparationItem;
  href?: string;
  iconClassName: string;
}) {
  return (
    <li className="flex flex-col items-start gap-[9px] rounded-card bg-surface-page p-4">
      <div className="flex w-full items-center gap-[9px]">
        <span
          aria-hidden="true"
          className={cn(
            'flex size-8.5 shrink-0 items-center justify-center rounded-control [&>svg]:size-4.5',
            iconClassName,
          )}
        >
          {icon}
        </span>
        <h3 className="min-w-0 flex-1 text-emphasis">{title}</h3>
        <Badge
          variant={item.inProgress ? 'accent' : 'neutral'}
          className={item.inProgress ? undefined : 'bg-surface-default'}
        >
          {item.badge}
        </Badge>
      </div>
      <p className="text-body-small break-keep whitespace-pre-line text-content-secondary">
        {item.description}
      </p>
      {href ? (
        <Link
          href={href}
          className="inline-flex h-control-compact items-center gap-1.5 rounded-control bg-action-secondary px-2 text-label text-action-secondary-foreground hover:bg-action-secondary-hover"
        >
          {item.actionLabel}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      ) : (
        <PendingLink>{item.actionLabel}</PendingLink>
      )}
    </li>
  );
}

export function ApplicationDetail({
  application,
  job,
  preparation,
  today,
  onTransition,
  onSaveNotes,
  onDeleteApplication,
  pendingLinks = false,
  ...scheduleActions
}: ApplicationDetailProps) {
  const { id, currentStatus, isClosed, notes, statusHistories } = application;
  const base = `/applications/${id}`;
  const todayKey = toKstDateKey(today);
  const subtitle = `${job.companyName} · ${job.positionTitle}`;
  const next = toDatedDetailSchedules(application.schedules).find(
    (schedule) => schedule.dateKey >= todayKey && !schedule.isCompleted,
  );
  const nextStatuses = getNextStatuses(currentStatus, statusHistories);

  return (
    <div className="min-w-0">
      <Breadcrumb
        ancestors={[{ label: '지원함', href: '/applications' }]}
        current={job.companyName}
      />
      <div className="space-y-5.5 px-4 pt-8 pb-8 md:px-content-gutter">
        <PageHeader
          className="border-b border-line pb-5.5"
          leading={
            <span
              aria-hidden="true"
              className="flex size-14 items-center justify-center rounded-control bg-brand-subtle text-label text-brand-subtle-foreground"
            >
              {Array.from(job.companyName)[0]}
            </span>
          }
          meta={
            <span className="-mb-0.5 flex flex-wrap items-center gap-2.5">
              <span className="text-emphasis">{job.companyName}</span>
              <Badge
                size="small"
                className="px-2"
                variant={
                  isClosed && currentStatus !== 'ACCEPTED'
                    ? 'neutral'
                    : 'growth'
                }
              >
                {APPLICATION_STATUS_LABEL[currentStatus]}
              </Badge>
            </span>
          }
          title={job.positionTitle}
          description={job.meta && <div className="-mt-0.5">{job.meta}</div>}
          descriptionSize="small"
          actions={
            <div className="flex items-center gap-5">
              {/* 종료 건 삭제는 미결(OPEN-07)이라 진행 중인 건에만 둔다. */}
              {!isClosed &&
                (onDeleteApplication ? (
                  <DeleteApplicationDialog
                    subtitle={subtitle}
                    onDelete={onDeleteApplication}
                  />
                ) : (
                  <PendingLink>삭제</PendingLink>
                ))}
              {nextStatuses.length > 0 && (
                <StatusChangeDialog
                  trigger={
                    <Button variant="secondary">
                      {isClosed ? '상태 정정' : '상태 변경'}
                    </Button>
                  }
                  subtitle={subtitle}
                  currentStatus={currentStatus}
                  nextStatuses={nextStatuses}
                  onTransition={onTransition}
                />
              )}
            </div>
          }
        />
        {isClosed && (
          <InlineFeedback
            title="종료된 지원 건이에요."
            description="내용은 볼 수 있지만 메모와 일정은 수정할 수 없어요."
          />
        )}
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24.5rem] lg:gap-x-12">
          <div className="min-w-0 space-y-5">
            <section aria-labelledby="preparation" className="space-y-3">
              <SectionHeader id="preparation" title="지원 준비" />
              <ul className="grid gap-3 sm:grid-cols-2">
                <PreparationCard
                  icon={<FileText />}
                  iconClassName="bg-brand-subtle text-brand-subtle-foreground"
                  title="자기소개서"
                  item={preparation.coverLetter}
                  href={pendingLinks ? undefined : `${base}/cover-letters`}
                />
                <PreparationCard
                  icon={<Search />}
                  iconClassName="bg-growth-background"
                  title="역량 갭 분석"
                  item={preparation.gapAnalysis}
                  href={pendingLinks ? undefined : `${base}/gap-analysis`}
                />
              </ul>
              <div className="flex min-h-14.5 flex-wrap items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-control bg-surface-page"
                >
                  <MessageCircle className="size-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-emphasis">모의 면접</h3>
                  <p className="mt-0.5 text-body-small text-content-secondary">
                    이 직무에 맞는 질문으로 답변을 연습하세요.
                  </p>
                </div>
                {pendingLinks ? (
                  <PendingLink>면접 준비</PendingLink>
                ) : (
                  <Link href="/interviews" className={linkClasses}>
                    면접 준비
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                )}
              </div>
            </section>
            <section
              aria-labelledby="job-info"
              className="space-y-3 border-t border-line pt-5"
            >
              <SectionHeader
                id="job-info"
                title="공고 정보"
                action={
                  pendingLinks ? (
                    <PendingLink>공고 상세 보기</PendingLink>
                  ) : (
                    <Link href={`${base}/job`} className={linkClasses}>
                      공고 상세 보기
                      <ChevronRight aria-hidden="true" className="size-4" />
                    </Link>
                  )
                }
              />
              {job.summary && (
                <p className="text-body-small text-content-secondary">
                  {job.summary}
                </p>
              )}
              <dl className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-body-small">
                {job.details.map((detail) => (
                  <div key={detail.label} className="contents">
                    <dt className="text-content-secondary">{detail.label}</dt>
                    <dd className="text-label break-words">{detail.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
          <div className="min-w-0 space-y-[19px]">
            <section aria-labelledby="schedules" className="space-y-3">
              <SectionHeader
                id="schedules"
                title="전형 일정"
                action={
                  !isClosed && (
                    <ScheduleFormDialog
                      {...scheduleActions}
                      subtitle={subtitle}
                      todayKey={todayKey}
                      trigger={
                        <Button
                          variant="tertiary"
                          size="compact"
                          className="-my-1 -mr-3.5 [&>span]:gap-1.5"
                          trailingIcon={<Plus />}
                        >
                          일정 등록
                        </Button>
                      }
                    />
                  )
                }
              />
              {next ? (
                <div className="flex items-center gap-3 rounded-card bg-surface-page p-3">
                  <p className="flex min-h-15 w-15.5 shrink-0 flex-col items-center justify-center rounded-control bg-growth-background text-growth-foreground">
                    <span className="text-emphasis">
                      {formatKstMonthDay(next.at)}
                    </span>
                    <span className="text-caption">
                      {weekdayOf(next.dateKey)}요일
                    </span>
                  </p>
                  <div className="min-w-0 space-y-[3px]">
                    <p className="text-emphasis break-words">{next.title}</p>
                    <p className="text-body-small break-words text-content-secondary">
                      {[formatKstTime(next.at), next.locationOrLink]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-body-small text-content-secondary">
                  다가오는 일정이 없어요.
                </p>
              )}
              <Link href={`${base}/schedules`} className={linkClasses}>
                전형 일정 보기
                <ChevronRight aria-hidden="true" className="size-4" />
              </Link>
            </section>
            <section
              aria-labelledby="history"
              className="space-y-2.5 border-t border-line pt-[19px]"
            >
              <SectionHeader
                id="history"
                title="상태 이력"
                action={
                  !isClosed && (
                    <NotesDialog
                      subtitle={subtitle}
                      notes={notes ?? ''}
                      onSave={onSaveNotes}
                      trigger={
                        <Button
                          variant="tertiary"
                          size="compact"
                          className="-my-1 -mr-3.5 [&>span]:gap-1.5"
                          trailingIcon={<Plus />}
                        >
                          지원 메모
                        </Button>
                      }
                    />
                  )
                }
              />
              {notes && (
                <p className="rounded-card bg-surface-page p-3 text-body-small break-words whitespace-pre-wrap">
                  {notes}
                </p>
              )}
              <ol className="divide-y divide-line-subtle">
                {statusHistories.map((history, index) => (
                  <li key={history.id} className="flex gap-[9px] py-[13px]">
                    <span
                      aria-hidden="true"
                      className={
                        // 최신 이력만 강조한다. 불합격·지원 철회로 끝난 점은 회색.
                        index === 0 &&
                        history.toStatus !== 'REJECTED' &&
                        history.toStatus !== 'WITHDRAWN'
                          ? 'mt-1.5 size-2 shrink-0 rounded-full bg-growth-indicator'
                          : 'mt-1.5 size-2 shrink-0 rounded-full bg-content-secondary'
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <p className="flex justify-between gap-2">
                        <span
                          className={
                            index === 0 ? 'text-emphasis' : 'text-label'
                          }
                        >
                          {APPLICATION_STATUS_LABEL[history.toStatus]}
                        </span>
                        <time
                          dateTime={history.changedAt as string}
                          className="text-body-small text-content-secondary"
                        >
                          {formatKstMonthDay(history.changedAt as string)}{' '}
                          {formatKstTime(history.changedAt as string)}
                        </time>
                      </p>
                      {history.memo && (
                        <p className="text-body-small mt-1 break-words whitespace-pre-wrap text-content-secondary">
                          {history.memo}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
