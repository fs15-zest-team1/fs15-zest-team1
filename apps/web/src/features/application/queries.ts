import { graphql } from '@/gql';

export const ApplicationsQuery = graphql(`
  query Applications($filter: ApplicationFilterInput) {
    applications(filter: $filter) {
      ...ApplicationCard
      jobPosting {
        companyName
        positionTitle
      }
    }
    applicationStats {
      byStatus {
        status
        count
      }
    }
  }
`);

export const ApplicationDetailQuery = graphql(`
  query ApplicationDetailPage($id: ID!) {
    application(id: $id) {
      ...ApplicationDetail
      jobPosting {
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

// 만료 30일 이내 스펙(P1). 전형 일정 조회와 따로 불러 실패해도 일정은 남긴다.
export const CalendarExpiringCertificationsQuery = graphql(`
  query CalendarExpiringCertifications {
    dashboardSummary {
      expiringCertifications {
        id
        name
        expiresAt
      }
    }
  }
`);

// 지원 건 상세의 자기소개서 카드는 작성한 문항이 있는지만 본다.
export const ApplicationCoverLetterStateQuery = graphql(`
  query ApplicationCoverLetterState($applicationId: ID!) {
    coverLetters(applicationId: $applicationId) {
      id
    }
  }
`);
