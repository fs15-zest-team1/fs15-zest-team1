'use client';

import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { useFragment as readFragment } from '@/gql/fragment-masking';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { CalendarError, CalendarLoading } from './calendar-states';
import { CalendarView } from './calendar-view';
import { CalendarScheduleFragment } from './fragments';
import {
  CalendarExpiringCertificationsQuery,
  CalendarSchedulesQuery,
} from './queries';

export function CalendarSchedules() {
  const { data, isPending, isFetching, refetch } = useQuery({
    queryKey: queryKeys.applicationSchedules,
    queryFn: ({ signal }) =>
      graphqlClient.request({ document: CalendarSchedulesQuery, signal }),
  });
  const certifications = useQuery({
    queryKey: queryKeys.expiringCertifications,
    queryFn: ({ signal }) =>
      graphqlClient.request({
        document: CalendarExpiringCertificationsQuery,
        signal,
      }),
  });

  if (isPending) return <CalendarLoading />;
  // 다시 불러오기에 실패해도 이미 받은 일정은 그대로 보여 준다.
  if (!data) {
    return (
      <CalendarError
        action={
          <Button
            variant="secondary"
            loading={isFetching}
            onClick={() => void refetch()}
          >
            다시 시도
          </Button>
        }
      />
    );
  }

  const closedIds = new Set(
    data.applications
      .filter((application) => application.isClosed)
      .map((application) => application.id),
  );
  const schedules = readFragment(CalendarScheduleFragment, data.schedules).map(
    (schedule) => ({
      ...schedule,
      isClosed: closedIds.has(schedule.applicationId),
    }),
  );

  // 일정을 받은 뒤(브라우저)에만 현재 시각을 읽는다.
  const expiring =
    certifications.data?.dashboardSummary.expiringCertifications.flatMap(
      ({ id, name, expiresAt }) =>
        expiresAt ? [{ id, name, dateKey: expiresAt as string }] : [],
    );

  return (
    <CalendarView
      schedules={schedules}
      certifications={expiring}
      certificationsError={
        certifications.isError && !certifications.data ? (
          <Button
            variant="secondary"
            size="compact"
            loading={certifications.isFetching}
            onClick={() => void certifications.refetch()}
          >
            스펙 다시 불러오기
          </Button>
        ) : undefined
      }
      today={new Date().toISOString()}
    />
  );
}
