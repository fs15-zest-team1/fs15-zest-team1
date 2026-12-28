'use client';

import { CalendarDays, ChevronRight, Clock } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Breadcrumb } from '@/components/layout/breadcrumb';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import {
  formatKstDate,
  formatKstMonthDay,
  formatKstTime,
  toKstDateKey,
  weekdayOf,
} from './date';
import type {
  ApplicationDetailData,
  ApplicationScheduleData,
  JobSummary,
} from './detail-types';
import {
  type ScheduleActions,
  ScheduleFormDialog,
} from './schedule-form-dialog';
import { PendingLink } from './pending-link';
import { ScheduleExportDialog } from './schedule-export-dialog';
import { groupSchedules } from './schedule-groups';
import { formatDDay } from './schedule-selectors';

export type ApplicationSchedulesProps = ScheduleActions & {
  application: ApplicationDetailData;
  job: JobSummary;
  /** 기준 시각 (ISO 8601). */
  today: string;
  /** 개인 공고 화면이 아직 없는 실제 경로에서 켠다. */
  pendingLinks?: boolean;
  /** 화면 제목 아래에 붙이는 알림. */
  notice?: ReactNode;
};

const linkClasses =
  'inline-flex items-center gap-1.5 rounded-tight text-label hover:underline';

function formatWhen(schedule: ApplicationScheduleData): string {
  const at = schedule.scheduledAt as string | null | undefined;
  if (!at) return '일시 미정';
  return `${formatKstDate(at)} (${weekdayOf(toKstDateKey(at))}) ${formatKstTime(at)}`;
}

export function ApplicationSchedules({
  application,
  job,
  today,
  pendingLinks = false,
  notice,
  ...actions
}: ApplicationSchedulesProps) {
  const { id, isClosed } = application;
  const todayKey = toKstDateKey(today);
  const groups = groupSchedules(application.schedules, todayKey);
  const next = groups.upcoming.find((schedule) => !schedule.isCompleted);
  const subtitle = `${job.companyName} · ${job.positionTitle}`;
  const form = { ...actions, subtitle, todayKey };

  const sections = [
    {
      key: 'upcoming',
      title: '다가오는 일정',
      items: groups.upcoming,
      empty: '다가오는 일정이 없어요.',
    },
    {
      key: 'undecided',
      title: '일시 미정',
      items: groups.undecided,
      empty: '일시 미정 일정이 없어요.',
    },
    {
      key: 'past',
      title: '지난 일정',
      items: groups.past,
      empty: '지난 일정이 없어요.',
    },
  ];

  return (
    <div className="min-w-0">
      {/* 시안 모양(지원함 > 회사)을 유지하면서 회사 이름에 상세 링크를 둔다. */}
      <Breadcrumb
        ancestors={[
          { label: '지원함', href: '/applications' },
          { label: job.companyName, href: `/applications/${id}` },
        ]}
        current=""
        className="[&_li:last-child]:hidden [&_li:nth-last-child(2)>a]:text-content-primary [&_li:nth-last-child(2)>svg]:hidden"
      />
      <div className="space-y-4 px-4 pt-[25px] pb-6 md:px-content-gutter">
        <PageHeader
          className="border-b border-line pb-4"
          title="전형 일정"
          description={subtitle}
          descriptionSize="small"
          actions={
            <ScheduleFormDialog
              closed={isClosed}
              {...form}
              trigger={<Button>일정 등록</Button>}
            />
          }
        />
        {notice}
        {isClosed && (
          <InlineFeedback
            title="종료된 지원 건이에요."
            description="일정은 볼 수 있지만 등록하거나 수정할 수 없어요."
          />
        )}
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_min(19rem,35%)] lg:gap-x-8">
          <div className="min-w-0 space-y-4">
            {sections.map((section) => (
              <section
                key={section.key}
                aria-labelledby={`schedules-${section.key}`}
                className="space-y-2"
              >
                <h2 id={`schedules-${section.key}`} className="text-heading-3">
                  {section.title}
                </h2>
                {section.items.length === 0 && (
                  <p className="text-body-small text-content-secondary">
                    {section.empty}
                  </p>
                )}
                <ul className="space-y-2.5">
                  {section.items.map((schedule) => {
                    const Icon = schedule.scheduledAt ? CalendarDays : Clock;
                    const at = schedule.scheduledAt as string | null;
                    // 다가오는 확정 일정에만 내보내기를 둔다.
                    const exportButton = section.key === 'upcoming' && at && (
                      <ScheduleExportDialog
                        schedule={{
                          ...schedule,
                          companyName: job.companyName,
                          scheduledAt: at,
                        }}
                        trigger={
                          <Button
                            variant="tertiary"
                            size="compact"
                            aria-label={`${schedule.title} 일정 내보내기`}
                          >
                            내보내기
                          </Button>
                        }
                      />
                    );
                    return (
                      <li
                        key={schedule.id}
                        className="flex min-h-[65px] flex-wrap items-center gap-3 rounded-control border border-line px-3.5 py-2.5"
                      >
                        <Icon aria-hidden="true" className="size-5 shrink-0" />
                        <div className="min-w-40 flex-1 space-y-[3px]">
                          <p className="flex flex-wrap items-center gap-2 text-emphasis">
                            <span className="break-words break-keep">
                              {schedule.title}
                            </span>
                            {schedule.isCompleted && (
                              <Badge size="small">완료</Badge>
                            )}
                          </p>
                          <p className="text-body-small text-content-secondary">
                            {formatWhen(schedule)}
                          </p>
                        </div>
                        {schedule.isAutoGenerated ? (
                          <div className="ml-auto flex items-center gap-[15px]">
                            <span className="text-body-small text-content-secondary">
                              개인 공고에서 연동
                            </span>
                            {exportButton}
                            {pendingLinks ? (
                              <PendingLink>공고 보기</PendingLink>
                            ) : (
                              <Link
                                href={`/applications/${id}/job`}
                                className={linkClasses}
                              >
                                공고 보기
                                <ChevronRight
                                  aria-hidden="true"
                                  className="size-4"
                                />
                              </Link>
                            )}
                          </div>
                        ) : (
                          <div className="ml-auto flex items-center gap-[15px]">
                            <span className="text-body-small break-all text-content-secondary">
                              {schedule.scheduledAt
                                ? schedule.locationOrLink
                                : '확정된 일시가 없어요.'}
                            </span>
                            {exportButton}
                            <ScheduleFormDialog
                              closed={isClosed}
                              {...form}
                              schedule={schedule}
                              trigger={
                                <Button
                                  variant="tertiary"
                                  size="compact"
                                  aria-label={`${schedule.title} 편집`}
                                  className="-mr-3.5 [&>span]:gap-[5px]"
                                  trailingIcon={<ChevronRight />}
                                >
                                  편집
                                </Button>
                              }
                            />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
          <aside aria-labelledby="next-schedule" className="space-y-2.5">
            <h2 id="next-schedule" className="text-heading-3">
              다음 전형
            </h2>
            {next ? (
              <div className="space-y-[5px] rounded-control bg-surface-page p-3">
                <p className="text-emphasis break-words">{next.title}</p>
                <p className="text-body-small">
                  {formatKstMonthDay(next.at)} ({weekdayOf(next.dateKey)}){' '}
                  {formatKstTime(next.at)}
                </p>
                <p className="text-body-small text-content-secondary">
                  {job.companyName}
                </p>
                {/* 종료된 지원 건은 남은 날짜를 세지 않는다. */}
                {!isClosed && next.dDay != null && (
                  <p className="text-label text-growth-foreground">
                    {formatDDay(next.dDay)}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-body-small text-content-secondary">
                예정된 전형이 없어요.
              </p>
            )}
            <Link href="/calendar" className={linkClasses}>
              내 일정에서 보기
              <ChevronRight aria-hidden="true" className="size-4" />
            </Link>
            <p className="text-body-small text-content-secondary">
              변경한 내용은 내 일정에도 표시돼요.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
