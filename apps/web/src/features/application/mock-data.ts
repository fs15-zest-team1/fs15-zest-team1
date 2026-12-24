import type { ApplicationStatus } from '@/gql/graphql';
import type { ApplicationCardData } from './types';

// Figma SCR-APP-001의 예시 데이터. 실제 API 연결 시 제거한다.
export const MOCK_TODAY = '2026-12-12T00:00:00+09:00';

type Seed = {
  id: string;
  companyName: string;
  positionTitle: string;
  currentStatus: ApplicationStatus;
  appliedAt?: string;
  closedAt?: string;
  schedule?: [title: string, date: string];
};

const seeds: Seed[] = [
  {
    id: '1',
    companyName: '루프웍스',
    positionTitle: '서비스 기획 인턴',
    currentStatus: 'INTERESTED',
    schedule: ['서류 마감', '2026-12-20'],
  },
  {
    id: '2',
    companyName: '웨이브리',
    positionTitle: '프론트엔드 개발자',
    currentStatus: 'INTERESTED',
  },
  {
    id: '3',
    companyName: '코드피크',
    positionTitle: '백엔드 엔지니어',
    currentStatus: 'APPLIED',
    appliedAt: '2026-12-09',
  },
  {
    id: '4',
    companyName: '오빗나인',
    positionTitle: '웹 프론트엔드 개발자',
    currentStatus: 'APPLIED',
    appliedAt: '2026-12-10',
  },
  {
    id: '5',
    companyName: '플로우스텝',
    positionTitle: '데이터 분석가',
    currentStatus: 'DOC_PASSED',
    schedule: ['코딩테스트', '2026-12-18'],
  },
  {
    id: '6',
    companyName: '모노랩',
    positionTitle: '프론트엔드 엔지니어',
    currentStatus: 'INTERVIEW',
    schedule: ['직무 면접', '2026-12-16'],
  },
  {
    id: '7',
    companyName: '테라코어',
    positionTitle: '플랫폼 엔지니어',
    currentStatus: 'INTERVIEW',
    schedule: ['기술 면접', '2026-12-17'],
  },
  {
    id: '8',
    companyName: '노드포인트',
    positionTitle: '웹 개발 인턴',
    currentStatus: 'ACCEPTED',
    closedAt: '2026-12-08',
  },
];

const atNoon = (date: string) => `${date}T12:00:00+09:00`;

export const MOCK_APPLICATIONS: readonly ApplicationCardData[] = seeds.map(
  ({ schedule, appliedAt, closedAt, ...seed }) => ({
    ...seed,
    appliedAt: appliedAt ? atNoon(appliedAt) : null,
    closedAt: closedAt ? atNoon(closedAt) : null,
    schedules: schedule
      ? [
          {
            id: `${seed.id}-schedule`,
            title: schedule[0],
            scheduledAt: atNoon(schedule[1]),
            isCompleted: false,
          },
        ]
      : [],
  }),
);
