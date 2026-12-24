import { graphql } from '@/gql';

export const ApplicationsQuery = graphql(`
  query Applications {
    applications {
      ...ApplicationCard
    }
  }
`);

// 통합 일정 API(ZST-63) 전까지 지원 건별 일정을 모아 쓴다.
export const CalendarSchedulesQuery = graphql(`
  query CalendarSchedules {
    applications {
      isClosed
      schedules {
        ...CalendarSchedule
      }
    }
  }
`);
