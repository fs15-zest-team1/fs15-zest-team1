import { graphql } from '@/gql';

// 지원 카드가 쓰는 필드. 기업명·포지션명은 Application.jobPosting 공개 후 추가한다.
export const ApplicationCardFragment = graphql(`
  fragment ApplicationCard on Application {
    id
    currentStatus
    appliedAt
    closedAt
    schedules {
      id
      title
      scheduledAt
      isCompleted
    }
  }
`);

export const CalendarScheduleFragment = graphql(`
  fragment CalendarSchedule on ApplicationSchedule {
    id
    applicationId
    companyName
    title
    scheduledAt
    dDay
    isCompleted
  }
`);
