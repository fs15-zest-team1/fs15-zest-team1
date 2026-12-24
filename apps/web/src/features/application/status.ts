import type { ApplicationStatus } from '@/gql/graphql';

export const APPLICATION_STATUS_LABEL: Record<ApplicationStatus, string> = {
  INTERESTED: '관심',
  APPLIED: '지원 완료',
  DOC_PASSED: '서류 합격',
  INTERVIEW: '면접 진행',
  ACCEPTED: '최종 합격',
  REJECTED: '불합격',
  WITHDRAWN: '지원 철회',
};

export type BoardColumn = {
  id: string;
  label: string;
  statuses: readonly ApplicationStatus[];
};

// 칸반은 진행 4단계와 종료 3상태 묶음으로 표시한다 (SCR-APP-001).
export const BOARD_COLUMNS: readonly BoardColumn[] = [
  { id: 'interested', label: '관심', statuses: ['INTERESTED'] },
  { id: 'applied', label: '지원 완료', statuses: ['APPLIED'] },
  { id: 'doc-passed', label: '서류 합격', statuses: ['DOC_PASSED'] },
  { id: 'interview', label: '면접 진행', statuses: ['INTERVIEW'] },
  {
    id: 'closed',
    label: '종료',
    statuses: ['ACCEPTED', 'REJECTED', 'WITHDRAWN'],
  },
];

export function isClosedStatus(status: ApplicationStatus): boolean {
  return (
    status === 'ACCEPTED' || status === 'REJECTED' || status === 'WITHDRAWN'
  );
}
