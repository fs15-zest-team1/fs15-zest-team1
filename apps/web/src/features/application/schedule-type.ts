import type { ScheduleType } from '@/gql/graphql';

export const SCHEDULE_TYPE_LABEL: Record<ScheduleType, string> = {
  DOC_DEADLINE: '서류 마감',
  CODING_TEST: '코딩테스트',
  ASSIGNMENT_PORTFOLIO: '과제·포트폴리오',
  APTITUDE_TEST: '인적성·필기',
  FIRST_INTERVIEW: '1차 면접',
  SECOND_INTERVIEW: '2차 면접',
  RESULT_ANNOUNCEMENT: '결과 발표',
  ETC: '기타',
};
