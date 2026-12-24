import { graphql } from '@/gql';

export const ApplicationsQuery = graphql(`
  query Applications {
    applications {
      ...ApplicationCard
    }
  }
`);

// Application.jobPosting 공개 전까지 기업명·포지션명은 일정에서 가져온다.
export const ApplicationDetailQuery = graphql(`
  query ApplicationDetailPage($id: ID!) {
    application(id: $id) {
      ...ApplicationDetail
      schedules {
        companyName
        positionTitle
      }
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
