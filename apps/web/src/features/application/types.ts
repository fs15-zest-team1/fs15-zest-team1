import type {
  ApplicationCardFragment,
  CalendarScheduleFragment,
} from '@/gql/graphql';

// companyName·positionTitle은 jobPosting에서 펼쳐 담는다.
export type ApplicationCardData = Omit<
  ApplicationCardFragment,
  ' $fragmentName'
> & {
  companyName: string;
  positionTitle: string;
};

// isClosed는 일정 타입에 없어 화면에서 지원 건 상태로 채운다.
export type ScheduleData = Omit<CalendarScheduleFragment, ' $fragmentName'> & {
  isClosed: boolean;
};

/** 만료 임박 자격증·어학 스펙. dateKey는 만료일(YYYY-MM-DD)이다. */
export type ExpiringCertification = {
  id: string;
  name: string;
  dateKey: string;
};
