import type { ApplicationStatus } from '@/gql/graphql';
import type { StatusHistoryData } from './detail-types';
import { isClosedStatus } from './status';

const ACTIVE_ORDER: readonly ApplicationStatus[] = [
  'INTERESTED',
  'APPLIED',
  'DOC_PASSED',
  'INTERVIEW',
];

/**
 * 고를 수 있는 다음 상태. 최종 판정은 서버가 한다(03_API_CONTRACT 6장 3번).
 * histories는 서버가 준 순서(최신 먼저)를 그대로 쓴다.
 */
export function getNextStatuses(
  current: ApplicationStatus,
  histories: readonly StatusHistoryData[],
): ApplicationStatus[] {
  if (isClosedStatus(current)) {
    const last = histories[0];
    return last?.toStatus === current && last.fromStatus
      ? [last.fromStatus]
      : [];
  }

  const step = ACTIVE_ORDER.indexOf(current);
  return [
    ...ACTIVE_ORDER.slice(step + 1),
    ...(step >= 2 ? (['ACCEPTED'] as const) : []),
    ...(step >= 1 ? (['REJECTED'] as const) : []),
    'WITHDRAWN',
  ];
}
