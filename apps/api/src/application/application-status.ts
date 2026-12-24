export const ACTIVE_APPLICATION_STATUSES = [
  'INTERESTED',
  'APPLIED',
  'DOC_PASSED',
  'INTERVIEW',
] as const;

export const CLOSED_APPLICATION_STATUSES = [
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
] as const;

export const APPLICATION_STATUSES = [
  ...ACTIVE_APPLICATION_STATUSES,
  ...CLOSED_APPLICATION_STATUSES,
] as const;

export type ActiveApplicationStatus =
  (typeof ACTIVE_APPLICATION_STATUSES)[number];
export type ClosedApplicationStatus =
  (typeof CLOSED_APPLICATION_STATUSES)[number];
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export function isActiveApplicationStatus(
  status: ApplicationStatus,
): status is ActiveApplicationStatus {
  return ACTIVE_APPLICATION_STATUSES.some((active) => active === status);
}

export function isClosedApplicationStatus(
  status: ApplicationStatus,
): status is ClosedApplicationStatus {
  return CLOSED_APPLICATION_STATUSES.some((closed) => closed === status);
}
