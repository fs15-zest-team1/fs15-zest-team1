import type {
  ApplicationCardFragment,
  CalendarScheduleFragment,
} from '@/gql/graphql';

// companyName·positionTitle은 Application.jobPosting 공개 전까지 화면 전용 필드다.
export type ApplicationCardData = Omit<
  ApplicationCardFragment,
  ' $fragmentName'
> & {
  companyName: string;
  positionTitle: string;
};

// isClosed는 일정 타입에 없어 화면에서 지원 건 상태로 채운다. 통합 일정 API(ZST-63) 연결 시 다시 정한다.
export type ScheduleData = Omit<CalendarScheduleFragment, ' $fragmentName'> & {
  isClosed: boolean;
};
