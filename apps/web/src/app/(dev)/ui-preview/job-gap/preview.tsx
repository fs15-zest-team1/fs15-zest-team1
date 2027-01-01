'use client';

import { JobGapAnalysisResultSchema } from '@zest/shared';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { GapResult } from '@/app/applications/[appId]/gap-analysis/gap-result';
import { InlineFeedback } from '@/components/ui/inline-feedback';

const first = '16ebcd7c-a9f6-4695-87c0-000000000001';
const second = '16ebcd7c-a9f6-4695-87c0-000000000002';
const titles = new Map([
  [first, '주문 화면 속도 개선'],
  [second, '공통 UI 컴포넌트 구축'],
  ['16ebcd7c-a9f6-4695-87c0-000000000003', '신규 고객 인터뷰'],
]);

const sample = JobGapAnalysisResultSchema.parse({
  overallFitScore: 75,
  radarScores: [
    { axis: 'PROBLEM_ANALYSIS', requiredScore: 80, myScore: 92 },
    { axis: 'DOMAIN_DESIGN', requiredScore: 92, myScore: 73 },
    { axis: 'EXECUTION_QUALITY', requiredScore: 85, myScore: 95 },
    { axis: 'DATA_IMPACT', requiredScore: 86, myScore: 0 },
    { axis: 'COLLAB_COMM', requiredScore: 75, myScore: 88 },
    { axis: 'OWNERSHIP_GROWTH', requiredScore: 0, myScore: 0 },
  ],
  requirementChecks: [
    {
      requirementType: 'REQUIRED',
      requirementText: 'React와 TypeScript 기반 서비스 개발',
      isMet: true,
      evidenceSummary:
        '주문 화면의 상태 관리를 개선해 첫 화면 로딩 시간을 2.8초에서 1.4초로 줄였습니다.',
      relatedExperienceId: first,
      defenseGuide: null,
    },
    {
      requirementType: 'REQUIRED',
      requirementText: '디자이너와 협업한 경험',
      isMet: true,
      evidenceSummary:
        '디자이너와 컴포넌트 명세를 정리하고 공통 UI 12종을 배포했습니다.',
      relatedExperienceId: second,
      defenseGuide: null,
    },
    {
      requirementType: 'PREFERRED',
      requirementText: '사용자 행동 데이터 기반의 실험 설계',
      isMet: false,
      evidenceSummary:
        '성능 개선 수치는 있지만 주문 완료율에 미친 영향은 확인하기 어렵습니다.',
      relatedExperienceId: first,
      defenseGuide:
        '주문 완료율을 어떻게 측정할지 설명하고, 실제 측정한 로딩 시간과 앞으로 확인할 지표를 구분해 주세요.',
    },
  ],
  recommendedExperiences: [
    {
      experienceId: first,
      matchScore: 94,
      reason:
        '렌더링 병목을 찾아 개선한 과정과 전후 수치로 문제 해결 역량을 보여줄 수 있어요.',
    },
    {
      experienceId: second,
      matchScore: 87,
      reason:
        '화면별로 달랐던 버튼 동작을 하나의 규칙으로 합의한 과정을 설명해 보세요.',
    },
  ],
});

export function Preview() {
  const state = useSearchParams().get('state');
  const [action, setAction] = useState('');
  const [ran, setRan] = useState(false);
  const missing =
    state === 'empty' ||
    state === 'quota' ||
    state === 'new' ||
    state === 'incomplete';
  return (
    <>
      {action && <InlineFeedback className="mb-4" title={action} />}
      <GapResult
        jobLabel="오솔지도 · 프론트엔드 개발자"
        analyzedAt="2026. 12. 28."
        analysis={missing && !ran ? null : sample}
        experienceTitles={
          state === 'removed' ? new Map([[first, titles.get(first)!]]) : titles
        }
        remainingAiQuota={
          state === 'quota' || state === 'last' ? 0 : ran ? 28 : 29
        }
        isStale={(state === 'stale' || state === 'removed') && !ran}
        closed={state === 'closed'}
        pending={state === 'pending'}
        missingRequirements={state === 'incomplete'}
        hasExperiences={state !== 'empty'}
        error={
          state === 'error' && !ran
            ? '분석에 실패했습니다. 다시 시도하거나 직접 경험을 선택할 수 있어요.'
            : undefined
        }
        onRun={() => {
          setRan(true);
          setAction('예시 결과를 불러왔습니다.');
        }}
        onAddExperience={() => setAction('경험 등록 예시')}
        onEditPosting={() => setAction('공고 수정 예시')}
        onChoose={(ids) =>
          setAction(
            `자소서에 쓸 경험으로 ${ids.map((id) => titles.get(id)).join(', ')} 선택`,
          )
        }
      />
    </>
  );
}
