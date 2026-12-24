import type { Experience, ExperienceDraft, ExperienceTag } from './types';

/**
 * Figma 화면용 예시 태그입니다. OPEN-02 확정 전 제품 시드 목록이 아닙니다.
 */
export const MOCK_TAGS: ExperienceTag[] = [
  {
    id: 'tag-api',
    name: 'API 연동',
    axis: 'DOMAIN_DESIGN',
    isActive: true,
  },
  {
    id: 'tag-error',
    name: '오류 처리',
    axis: 'EXECUTION_QUALITY',
    isActive: true,
  },
  {
    id: 'tag-quality',
    name: '품질 개선',
    axis: 'EXECUTION_QUALITY',
    isActive: true,
  },
  {
    id: 'tag-a11y',
    name: '웹 접근성',
    axis: 'EXECUTION_QUALITY',
    isActive: true,
  },
  {
    id: 'tag-collab',
    name: '협업',
    axis: 'COLLAB_COMM',
    isActive: true,
  },
  {
    id: 'tag-debug',
    name: '디버깅',
    axis: 'PROBLEM_ANALYSIS',
    isActive: true,
  },
  {
    id: 'tag-metric',
    name: '지표 분석',
    axis: 'DATA_IMPACT',
    isActive: true,
  },
  {
    id: 'tag-learn',
    name: '신규 기술 도입',
    axis: 'OWNERSHIP_GROWTH',
    isActive: true,
  },
  {
    id: 'tag-component',
    name: '공통 컴포넌트',
    axis: 'DOMAIN_DESIGN',
    isActive: true,
  },
  {
    id: 'tag-perf',
    name: '성능 최적화',
    axis: 'EXECUTION_QUALITY',
    isActive: true,
  },
  {
    id: 'tag-impact',
    name: '성과 검증',
    axis: 'DATA_IMPACT',
    isActive: true,
  },
  {
    id: 'tag-inactive',
    name: '비활성 태그',
    axis: 'COLLAB_COMM',
    isActive: false,
  },
];

export const AXIS_LABEL = {
  DOMAIN_DESIGN: '직무 설계·전문성',
  EXECUTION_QUALITY: '실행력·품질 최적화',
  COLLAB_COMM: '협업·커뮤니케이션',
  PROBLEM_ANALYSIS: '문제 정의·분석력',
  DATA_IMPACT: '데이터·성과 검증',
  OWNERSHIP_GROWTH: '주도성·학습 및 성장',
} as const;

export const AXIS_ORDER = [
  'DOMAIN_DESIGN',
  'EXECUTION_QUALITY',
  'COLLAB_COMM',
  'PROBLEM_ANALYSIS',
  'DATA_IMPACT',
  'OWNERSHIP_GROWTH',
] as const;

export const MOCK_GITHUB_URL = 'https://github.com/zest-demo/workspace-web';
export const MOCK_GITHUB_ID = 'seojian-demo';

export const MOCK_EXPERIENCES: Experience[] = [
  {
    id: 'exp-1',
    title: '공통 폼 접근성 개선',
    roleTitle: '프론트엔드 개발',
    periodStart: '2026-10-01',
    periodEnd: '2026-11-30',
    isOngoing: false,
    toolsAndSkills: ['React', 'TypeScript'],
    situation:
      '팀 프로젝트에서 키보드만으로 입력 폼을 사용하면 오류가 난 입력칸을 빠르게 찾기 어려웠어요. 화면마다 안내 방식도 달랐어요.',
    task: '공통 입력 컴포넌트에서 오류가 난 위치를 분명히 안내하고, 키보드로 해당 입력칸까지 이동할 수 있게 해야 했어요.',
    action:
      '키보드로 같은 폼을 제출해 문제를 재현했어요. 공통 입력의 오류 안내를 정리하고, 제출 실패 시 오류가 난 입력칸으로 포커스를 옮기도록 수정했어요.',
    result:
      '수정 전후에 키보드로 같은 폼을 제출했어요. 오류 안내 뒤 해당 입력칸으로 이동하는 것을 확인했고, 동일한 공통 입력을 쓰는 다른 화면에도 같은 동작을 적용했어요.',
    listSummary:
      '키보드로 오류 위치를 찾기 어려운 문제를 재현했어요.\n공통 입력의 포커스 이동과 오류 안내를 개선했어요.',
    sourceType: 'MANUAL',
    sourceUrl: null,
    projectKind: 'team',
    tagIds: ['tag-a11y', 'tag-quality'],
    connectedMaterials: ['모노랩 · 자기소개서 문항 1'],
  },
  {
    id: 'exp-2',
    title: 'API 오류 처리 통합',
    roleTitle: '프론트엔드 개발',
    periodStart: '2026-11-01',
    periodEnd: '2026-11-30',
    isOngoing: false,
    toolsAndSkills: ['React', 'TypeScript'],
    situation:
      '프로젝트의 여러 화면에서 API 호출 실패를 다르게 처리해 오류 안내와 재시도 동작이 일관되지 않았어요.',
    task: '실패한 요청을 사용자가 다시 시도할 수 있도록, 입력값과 오류 안내를 유지하는 공통 흐름을 만들고 싶었어요.',
    action:
      'PR #24에서 화면별 오류 처리를 공통 경로로 옮겼어요. 요청 실패 시 폼 입력을 유지하고 같은 요청을 다시 보낼 수 있도록 구현했어요.',
    result:
      '확인한 화면에서 입력을 다시 작성하지 않고 요청을 다시 보낼 수 있었어요. 팀 전체의 결과는 이 개인 기여와 별도로 기록했어요.',
    listSummary:
      '화면별 API 오류 처리를 공통 흐름으로 통합했어요.\n실패 시 입력을 유지하고 다시 시도할 수 있게 했어요.',
    sourceType: 'GITHUB',
    sourceUrl: MOCK_GITHUB_URL,
    projectKind: 'personal',
    tagIds: ['tag-api', 'tag-error'],
    connectedMaterials: [],
  },
  {
    id: 'exp-3',
    title: '컴포넌트 검토 기준 정리',
    roleTitle: '프론트엔드 개발',
    periodStart: '2026-09-01',
    periodEnd: '2026-10-15',
    isOngoing: false,
    toolsAndSkills: ['React', 'TypeScript'],
    situation:
      '팀 프로젝트에서 공통 컴포넌트의 검토 기준을 정리했어요. 리뷰 때 버튼과 입력창의 일부 상태가 누락되는 문제를 발견했습니다.',
    task: '누락을 줄이기 위해 리뷰에서 확인할 버튼·입력창 상태를 팀과 합의해야 했어요.',
    action:
      '리뷰에서 확인할 버튼·입력창 상태를 팀과 합의하고, 체크 기준을 문서로 정리했어요.',
    result: '리뷰에 같은 기준을 적용해 누락된 상태를 확인할 수 있었어요.',
    listSummary:
      '팀에서 버튼과 입력창의 검토 기준을 합의했어요.\n리뷰에 같은 기준을 적용해 누락된 상태를 확인했어요.',
    sourceType: 'INTERVIEW_CHAT',
    sourceUrl: null,
    projectKind: 'team',
    tagIds: ['tag-component', 'tag-collab'],
    connectedMaterials: [],
  },
  {
    id: 'exp-4',
    title: '대시보드 로딩 개선',
    roleTitle: '프론트엔드 개발',
    periodStart: '2026-08-01',
    periodEnd: '2026-09-20',
    isOngoing: false,
    toolsAndSkills: ['React', 'TypeScript'],
    situation: '반복 요청이 발생하는 구간을 찾아 조회를 묶었어요.',
    task: '대시보드 로딩이 느린 원인을 찾고 같은 조건에서 개선 효과를 확인해야 했어요.',
    action: '반복 조회를 한 흐름으로 묶고 변경 전후 로딩 경로를 비교했어요.',
    result: '변경 전후 로딩 경로를 같은 조건에서 비교했어요.',
    listSummary:
      '반복 요청이 발생하는 구간을 찾아 조회를 묶었어요.\n변경 전후 로딩 경로를 같은 조건에서 비교했어요.',
    sourceType: 'MANUAL',
    sourceUrl: null,
    projectKind: 'personal',
    tagIds: ['tag-perf', 'tag-impact'],
    connectedMaterials: [],
  },
];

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
  projectKind: 'personal',
  tagIds: [],
  githubDuplicate: false,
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
  projectKind: 'personal',
  tagIds: ['tag-api', 'tag-error'],
  githubDuplicate: false,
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
  projectKind: 'team',
  tagIds: ['tag-component', 'tag-collab'],
  githubDuplicate: false,
};

export function experienceToDraft(experience: Experience): ExperienceDraft {
  return {
    title: experience.title,
    roleTitle: experience.roleTitle,
    periodStart: experience.periodStart,
    periodEnd: experience.periodEnd,
    isOngoing: experience.isOngoing,
    toolsAndSkillsText: experience.toolsAndSkills.join(', '),
    situation: experience.situation,
    task: experience.task,
    action: experience.action,
    result: experience.result,
    sourceType: experience.sourceType,
    sourceUrl: experience.sourceUrl,
    projectKind: experience.projectKind,
    tagIds: [...experience.tagIds],
    githubDuplicate: false,
  };
}

export function tagNameById(id: string): string {
  return MOCK_TAGS.find((tag) => tag.id === id)?.name ?? id;
}
