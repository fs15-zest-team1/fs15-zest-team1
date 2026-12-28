import type { ExperienceDraft } from './types';

export type MockExperience = {
  id: string;
  title: string;
  sourceUrl: string | null;
};

/**
 * Figma 화면용 예시 경험입니다. 인터뷰·GitHub Mock 흐름의 중복 확인에만 씁니다.
 */
export const MOCK_EXPERIENCES: MockExperience[] = [
  {
    id: 'exp-2',
    title: 'API 오류 처리 통합',
    sourceUrl: 'https://github.com/zest-demo/workspace-web',
  },
];

export const MOCK_GITHUB_URL = 'https://github.com/zest-demo/workspace-web';
export const MOCK_GITHUB_ID = 'seojian-demo';

export const EMPTY_DRAFT: ExperienceDraft = {
  title: '',
  roleTitle: '',
  periodStart: null,
  periodEnd: null,
  isOngoing: false,
  toolsAndSkillsText: '',
  situation: '',
  task: '',
  action: '',
  result: '',
  sourceType: 'MANUAL',
  sourceUrl: null,
  tagIds: [],
  aiSuggestedTagIds: [],
  githubDuplicate: false,
  extractionToken: null,
};

export const GITHUB_REVIEW_DRAFT: ExperienceDraft = {
  title: 'API 오류 처리 통합',
  roleTitle: '프론트엔드 개발',
  periodStart: '2026-11-01',
  periodEnd: '2026-11-30',
  isOngoing: false,
  toolsAndSkillsText: 'React, TypeScript',
  situation:
    '프로젝트의 여러 화면에서 API 호출 실패를 다르게 처리해 오류 안내와 재시도 동작이 일관되지 않았어요.',
  task: '실패한 요청을 사용자가 다시 시도할 수 있도록, 입력값과 오류 안내를 유지하는 공통 흐름을 만들고 싶었어요.',
  action:
    'PR #24에서 화면별 오류 처리를 공통 경로로 옮겼어요. 요청 실패 시 폼 입력을 유지하고 같은 요청을 다시 보낼 수 있도록 구현했어요.',
  result:
    '확인한 화면에서 입력을 다시 작성하지 않고 요청을 다시 보낼 수 있었어요. 팀 전체의 결과는 이 개인 기여와 별도로 기록했어요.',
  sourceType: 'GITHUB',
  sourceUrl: MOCK_GITHUB_URL,
  tagIds: [],
  aiSuggestedTagIds: [],
  githubDuplicate: false,
  extractionToken: null,
};

export const INTERVIEW_REVIEW_DRAFT: ExperienceDraft = {
  title: '컴포넌트 검토 기준 정리',
  roleTitle: '프론트엔드 개발',
  periodStart: '2026-09-01',
  periodEnd: '2026-10-15',
  isOngoing: false,
  toolsAndSkillsText: 'React, TypeScript',
  situation:
    '팀 프로젝트에서 공통 컴포넌트의 검토 기준을 정리했어요. 리뷰 때 버튼과 입력창의 일부 상태가 누락되는 문제를 발견했습니다.',
  task: '누락을 줄이기 위해 리뷰에서 확인할 버튼·입력창 상태를 팀과 합의해야 했어요.',
  action:
    '리뷰에서 확인할 버튼·입력창 상태를 팀과 합의하고, 체크 기준을 문서로 정리했어요.',
  result: '리뷰에 같은 기준을 적용해 누락된 상태를 확인할 수 있었어요.',
  sourceType: 'INTERVIEW_CHAT',
  sourceUrl: null,
  tagIds: [],
  aiSuggestedTagIds: [],
  githubDuplicate: false,
  extractionToken: null,
};
