import type { ApplicationStatus, JobRoleCategory } from '@/gql/graphql';
import { APPLICATION_STATUS_LABEL } from './status';

export type ApplicationView = 'board' | 'list';

export type ApplicationFilters = {
  query: string;
  role: JobRoleCategory | 'ALL';
  /** 리스트 보기에서만 적용한다. 칸반은 열이 곧 상태다. */
  status: ApplicationStatus | 'ALL';
};

export const EMPTY_FILTERS: ApplicationFilters = {
  query: '',
  role: 'ALL',
  status: 'ALL',
};

/** API에 보낼 조건. 걸린 조건이 없으면 undefined. */
export function toFilterInput(
  { query, role, status }: ApplicationFilters,
  view: ApplicationView,
) {
  const input = {
    ...(query.trim() && { query: query.trim() }),
    ...(role !== 'ALL' && { roleCategory: role }),
    ...(view === 'list' && status !== 'ALL' && { status }),
  };
  return Object.keys(input).length > 0 ? input : undefined;
}

const ROLE_LABEL: Record<JobRoleCategory, string> = {
  DEV: '개발',
  PM: 'PM·기획',
  DESIGN: 'UI/UX 디자인',
  DATA: '데이터',
  QA: 'QA',
  ETC: '기타 IT',
};

export const ROLE_OPTIONS = [
  { value: 'ALL', label: '전체 직군' },
  ...Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label })),
];

export function getStatusOptions(
  counts?: readonly { status: ApplicationStatus; count: number }[],
) {
  return [
    { value: 'ALL', label: '전체 상태' },
    ...Object.entries(APPLICATION_STATUS_LABEL).map(([value, label]) => {
      const count = counts?.find((item) => item.status === value)?.count;
      return {
        value,
        label: count === undefined ? label : `${label} (${count})`,
      };
    }),
  ];
}
