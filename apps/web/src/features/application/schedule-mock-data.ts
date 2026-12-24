import type { ScheduleData } from './types';

// Figma SCR-APP-005의 예시 데이터. 실제 API 연결 시 제거한다. 기준일은 MOCK_TODAY다.
const seeds: [
  companyName: string,
  title: string,
  scheduledAt: string | null,
  dDay: number | null,
][] = [
  ['모노랩', '서류 마감', '2026-12-08T23:59', -4],
  ['모노랩', '직무 면접', '2026-12-16T14:00', 4],
  ['테라코어', '기술 면접', '2026-12-17T16:30', 5],
  ['플로우스텝', '코딩테스트', '2026-12-18T10:00', 6],
  ['루프웍스', '서류 마감', '2026-12-20T23:59', 8],
  ['웨이브리', '서류 마감', '2026-12-23T18:00', 11],
  ['모노랩', '결과 발표', null, null],
];

export const MOCK_SCHEDULES: readonly ScheduleData[] = seeds.map(
  ([companyName, title, scheduledAt, dDay], index) => ({
    id: `schedule-${index + 1}`,
    applicationId: `application-${index + 1}`,
    companyName,
    title,
    scheduledAt: scheduledAt ? `${scheduledAt}:00+09:00` : null,
    dDay,
    isCompleted: false,
    isClosed: false,
  }),
);
