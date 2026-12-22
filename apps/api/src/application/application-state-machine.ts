import {
  ACTIVE_APPLICATION_STATUSES,
  isActiveApplicationStatus,
  isClosedApplicationStatus,
  type ApplicationStatus,
  type ClosedApplicationStatus,
} from './application-status.js';

// The caller supplies the latest history selected by sequence_no, not changed_at.
export type LatestApplicationStatusHistory = Readonly<{
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
}>;

const minimumActiveStatusForClosure = {
  ACCEPTED: 'DOC_PASSED',
  REJECTED: 'APPLIED',
  WITHDRAWN: 'INTERESTED',
} as const satisfies Record<
  ClosedApplicationStatus,
  (typeof ACTIVE_APPLICATION_STATUSES)[number]
>;

/** Pure transition predicate; API error mapping and persistence are separate. */
export function canTransitionApplicationStatus(
  currentStatus: ApplicationStatus,
  targetStatus: ApplicationStatus,
  latestHistory?: LatestApplicationStatusHistory | null,
): boolean {
  if (isClosedApplicationStatus(currentStatus)) {
    return (
      isActiveApplicationStatus(targetStatus) &&
      latestHistory != null &&
      latestHistory.toStatus === currentStatus &&
      latestHistory.fromStatus === targetStatus
    );
  }

  const currentOrder = ACTIVE_APPLICATION_STATUSES.indexOf(currentStatus);

  if (isActiveApplicationStatus(targetStatus)) {
    return ACTIVE_APPLICATION_STATUSES.indexOf(targetStatus) > currentOrder;
  }

  const minimumOrder = ACTIVE_APPLICATION_STATUSES.indexOf(
    minimumActiveStatusForClosure[targetStatus],
  );
  return currentOrder >= minimumOrder;
}
