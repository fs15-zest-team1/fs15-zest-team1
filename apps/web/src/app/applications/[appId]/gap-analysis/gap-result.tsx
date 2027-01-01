'use client';

import type { JobGapFieldsFragment } from '@/gql/graphql';
import { RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { Diagnosis, ExperiencePicker, Recommendations } from './gap-diagnosis';
import { GapRadar } from './gap-radar';

type Analysis = Pick<
  JobGapFieldsFragment,
  | 'overallFitScore'
  | 'radarScores'
  | 'requirementChecks'
  | 'recommendedExperiences'
>;
type Props = {
  jobLabel: string;
  analysis: Analysis | null;
  analyzedAt?: string;
  analysisKey?: string;
  isStale: boolean;
  closed: boolean;
  hasExperiences: boolean;
  missingRequirements: boolean;
  experienceTitles: ReadonlyMap<string, string>;
  pending: boolean;
  manual?: boolean;
  error?: string;
  remainingAiQuota?: number;
  onRun: () => void;
  onAddExperience: () => void;
  onEditPosting: () => void;
  onChoose: (ids: string[]) => void;
};

function Summary({ analysis }: { analysis: Analysis }) {
  const { overallFitScore, requirementChecks, radarScores } = analysis;
  const met = requirementChecks.filter((item) => item.isMet).length;
  return (
    <div className="rounded-panel border border-line bg-surface-default px-5 py-5 md:px-8 md:py-6">
      <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-line pb-5">
        <div className="flex items-center gap-4">
          <h2 className="text-heading-3">종합 적합도</h2>
          <div className="flex items-baseline gap-1">
            <strong className="text-page-title text-action-primary">
              {overallFitScore}
            </strong>
            <span className="text-body-small text-content-secondary">
              / 100점
            </span>
          </div>
        </div>
        {requirementChecks.length > 0 && (
          <p className="text-body-small text-content-secondary">
            전체 요건 {requirementChecks.length}개 중{' '}
            <strong className="text-content-primary">{met}개 충족</strong>
          </p>
        )}
      </div>
      <GapRadar scores={radarScores} />
    </div>
  );
}

export function GapResult({
  jobLabel,
  analysis,
  analyzedAt,
  analysisKey,
  isStale,
  closed,
  hasExperiences,
  missingRequirements,
  experienceTitles,
  pending,
  manual,
  error,
  remainingAiQuota,
  onRun,
  onAddExperience,
  onEditPosting,
  onChoose,
}: Props) {
  const canAnalyze = !closed && hasExperiences;
  const quotaExceeded = remainingAiQuota === 0;
  const picker = canAnalyze && !pending && experienceTitles.size > 0 && (
    <ExperiencePicker titles={experienceTitles} onChoose={onChoose} />
  );
  const runButton = canAnalyze && !quotaExceeded && (
    <Button
      onClick={onRun}
      loading={pending}
      loadingLabel="분석 중…"
      leadingIcon={analysis ? <RefreshCw /> : undefined}
    >
      {error ? '다시 시도' : analysis ? '다시 분석' : '역량 분석 시작'}
    </Button>
  );
  return (
    <div className="mx-auto max-w-5xl space-y-5 break-keep text-content-primary [overflow-wrap:anywhere]">
      <PageHeader
        title="역량 갭 분석"
        description={
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{jobLabel}</span>
            {!closed && remainingAiQuota !== undefined && (
              <span className="text-label">
                오늘 남은 AI 사용 횟수 {remainingAiQuota}회
              </span>
            )}
            {analysis && analyzedAt && (
              <span className="text-label">분석일 {analyzedAt}</span>
            )}
          </div>
        }
        actions={analysis && runButton}
      />
      {closed ? (
        <InlineFeedback
          title="종료된 지원 건입니다."
          description={
            analysis
              ? '기존 분석 결과만 볼 수 있습니다.'
              : '저장된 분석 결과가 없습니다.'
          }
        />
      ) : !hasExperiences ? (
        <EmptyState
          title="분석에 사용할 경험을 등록해 주세요."
          description="경험을 한 개 이상 등록하면 공고 요건과 비교할 수 있어요."
          actions={<Button onClick={onAddExperience}>경험 등록</Button>}
        />
      ) : (
        <>
          {missingRequirements && (
            <InlineFeedback
              variant="warning"
              title="공고의 요구 역량을 판단하기 어려워요."
              description="공고 본문을 참고해 기술, 주요 업무, 자격 요건이나 우대 사항을 보완해 주세요."
              actions={
                <Button variant="secondary" onClick={onEditPosting}>
                  공고 수정
                </Button>
              }
            />
          )}
          {quotaExceeded ? (
            <InlineFeedback
              variant="warning"
              title="오늘의 AI 사용 한도를 모두 사용했습니다."
              description="한국 시간 자정 이후 다시 분석하거나 지금 직접 경험을 선택하세요."
              actions={picker}
            />
          ) : (
            error && (
              <InlineFeedback
                variant="error"
                title="분석을 완료하지 못했습니다."
                description={error}
                actions={picker}
              />
            )
          )}
          {!analysis && !quotaExceeded && (
            <EmptyState
              title="공고와 내 경험을 비교해 보세요."
              description="요건별 충족 근거와 자소서에 쓸 경험을 확인할 수 있어요."
              actions={
                <>
                  {runButton}
                  {manual && picker}
                </>
              }
            />
          )}
        </>
      )}
      {analysis && (
        <>
          {isStale && (
            <InlineFeedback
              variant="warning"
              title="분석 이후 공고 또는 내 정보가 변경됐습니다."
              description={
                canAnalyze
                  ? '최신 내용은 다시 분석하면 반영됩니다.'
                  : '이전 분석 시점의 결과입니다.'
              }
            />
          )}
          <Summary analysis={analysis} />
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            <Diagnosis
              checks={analysis.requirementChecks}
              titles={experienceTitles}
            />
            <div className="min-w-0 space-y-3">
              <Recommendations
                key={analysisKey ?? analyzedAt}
                items={analysis.recommendedExperiences}
                titles={experienceTitles}
                onChoose={canAnalyze && !pending ? onChoose : undefined}
              />
              {!error && !quotaExceeded && picker}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
