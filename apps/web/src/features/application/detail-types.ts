import type { ApplicationDetailFragment } from '@/gql/graphql';

// JOB의 JobPosting 타입이 공개되기 전까지 쓰는 화면 전용 타입이다.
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
  badge: string;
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
