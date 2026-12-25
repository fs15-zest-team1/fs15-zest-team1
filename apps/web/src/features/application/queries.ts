import { graphql } from '@/gql';

export const ApplicationsQuery = graphql(`
  query Applications($filter: ApplicationFilterInput) {
    applications(filter: $filter) {
      ...ApplicationCard
    }
    applicationStats {
      byStatus {
        status
        count
      }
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

// 일정에는 종료 여부가 없어 지원 건의 isClosed를 함께 읽는다.
export const CalendarSchedulesQuery = graphql(`
  query CalendarSchedules {
    schedules(filter: { includeUndecided: true }) {
      ...CalendarSchedule
    }
    applications {
      id
      isClosed
    }
  }
`);
