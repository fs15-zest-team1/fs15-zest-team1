import type { ApplicationDetailFragment } from '@/gql/graphql';

// 회사명·직무 외의 공고 정보는 아직 연결 전이라 화면 전용 타입을 쓴다.
export type JobSummary = {
  companyName: string;
  positionTitle: string;
  /** 예: '개인 공고 · 정규직 · 서울' */
  meta?: string;
  summary?: string;
  details: readonly { label: string; value: string }[];
};

// 자소서·갭 분석은 각 담당 도메인의 타입이 공개되기 전까지 화면 전용이다.
export type PreparationItem = {
  /** 진행 상태를 알 때만 보여준다. */
  badge?: string;
  inProgress?: boolean;
  description: string;
  actionLabel: string;
};

export type PreparationSummary = {
  coverLetter: PreparationItem;
  gapAnalysis: PreparationItem;
};

export type ApplicationDetailData = Omit<
  ApplicationDetailFragment,
  ' $fragmentName'
>;

export type ApplicationScheduleData =
  ApplicationDetailData['schedules'][number];

export type StatusHistoryData =
  ApplicationDetailData['statusHistories'][number];
