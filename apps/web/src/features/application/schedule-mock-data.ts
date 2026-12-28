import type { ScheduleData } from './types';

// Figma SCR-APP-005의 예시 데이터. 실제 API 연결 시 제거한다. 기준일은 MOCK_TODAY다.
const seeds: [
  companyName: string,
  title: string,
  scheduledAt: string | null,
][] = [
  ['모노랩', '서류 마감', '2026-12-08T23:59'],
  ['모노랩', '직무 면접', '2026-12-16T14:00'],
  ['테라코어', '기술 면접', '2026-12-17T16:30'],
  ['플로우스텝', '코딩테스트', '2026-12-18T10:00'],
  ['루프웍스', '서류 마감', '2026-12-20T23:59'],
  ['웨이브리', '서류 마감', '2026-12-23T18:00'],
  ['모노랩', '결과 발표', null],
];

export const MOCK_SCHEDULES: readonly ScheduleData[] = seeds.map(
  ([companyName, title, scheduledAt], index) => ({
    id: `schedule-${index + 1}`,
    applicationId: `application-${index + 1}`,
    companyName,
    title,
    scheduledAt: scheduledAt ? `${scheduledAt}:00+09:00` : null,
    locationOrLink: title === '직무 면접' ? '화상 면접' : null,
    isCompleted: false,
    isClosed: false,
  }),
);
