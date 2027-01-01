import { createHash } from 'node:crypto';
import { JobGapAnalysisResultSchema } from '@zest/shared';
import type { CompetencyAxis } from '@/experience/experience.model.js';
import type { GapInput } from './gap-sources.js';
import type { SavedGap } from './gap-analysis.repository.js';

type Version = { id: string; updatedAt: Date };

function versions(rows: Version[]) {
  return rows
    .map(({ id, updatedAt }) => [id, updatedAt.toISOString()])
    .sort(([left], [right]) => left.localeCompare(right));
}

type Profile = {
  experiences: (Version & {
    tags: { tag: { id: string; axis: CompetencyAxis } }[];
  })[];
  certifications: Version[];
};

// 03_API_CONTRACT §6.5. Keep one pair per mapping, including a tag shared
// by two experiences. Never include the application status in this hash.
function profileVersions(input: Profile) {
  const expTags = input.experiences
    .flatMap(({ tags }) => tags.map(({ tag }) => [tag.id, tag.axis]))
    .sort(([a, x], [b, y]) => a.localeCompare(b) || x.localeCompare(y));
  return {
    experiences: versions(input.experiences),
    expTags,
    certifications: versions(input.certifications),
  };
}

function hashWithJob(
  profile: ReturnType<typeof profileVersions>,
  updatedAt: Date,
) {
  const json = JSON.stringify({
    ...profile,
    jobPostingUpdatedAt: updatedAt.toISOString(),
  });
  return createHash('sha256').update(json, 'utf8').digest('hex');
}

export function analysisInputHash(
  input: Profile & { job: { updatedAt: Date } },
) {
  return hashWithJob(profileVersions(input), input.job.updatedAt);
}

// The shared schema enforces array length and score bounds. Each of the
// six axes must also be present exactly once for a meaningful comparison.
const modelResult = JobGapAnalysisResultSchema.omit({
  overallFitScore: true,
}).refine(
  ({ radarScores }) =>
    new Set(radarScores.map(({ axis }) => axis)).size === radarScores.length,
  { path: ['radarScores'], message: '역량 축은 중복될 수 없습니다.' },
);

// Reject unknown references inside the common AI wrapper so that a failed
// validation restores the quota and never replaces the last good analysis.
export function gapResultFor(experiences: ReadonlyArray<{ id: string }>) {
  const allowed = new Set(experiences.map(({ id }) => id));
  return modelResult
    .refine(
      ({ recommendedExperiences }) => {
        const ids = recommendedExperiences.map(
          ({ experienceId }) => experienceId,
        );
        return (
          new Set(ids).size === ids.length && ids.every((id) => allowed.has(id))
        );
      },
      {
        path: ['recommendedExperiences'],
        message: '추천 경험을 확인할 수 없습니다.',
      },
    )
    .refine(
      ({ requirementChecks }) =>
        requirementChecks.every(
          ({ relatedExperienceId }) =>
            relatedExperienceId === null || allowed.has(relatedExperienceId),
        ),
      {
        path: ['requirementChecks'],
        message: '진단 근거를 확인할 수 없습니다.',
      },
    );
}

export type GapResult = ReturnType<typeof JobGapAnalysisResultSchema.parse>;
export type GapAssessment = ReturnType<typeof modelResult.parse>;

// Surplus evidence in one area must never offset a shortfall in another.
export function scoreGap(assessment: GapAssessment): GapResult | null {
  let required = 0;
  let covered = 0;
  const radarScores = assessment.radarScores.map((axis) => {
    if (axis.requiredScore === 0) return { ...axis, myScore: 0 };
    required += axis.requiredScore;
    covered += Math.min(axis.myScore, axis.requiredScore);
    return axis;
  });
  if (!required) return null;
  return JobGapAnalysisResultSchema.parse({
    ...assessment,
    radarScores,
    overallFitScore: Math.round((100 * covered) / required),
  });
}

// A loader batch belongs to one user. Sort and index the shared inputs once.
export function prepareGapProfile(
  current: Pick<GapInput, 'experiences' | 'certifications'>,
) {
  return {
    versions: profileVersions(current),
    available: new Map(
      current.experiences.map((experience) => [experience.id, experience]),
    ),
  };
}

export function presentGap(
  row: SavedGap,
  profile: ReturnType<typeof prepareGapProfile>,
  jobUpdatedAt: Date,
) {
  const { available } = profile;
  return {
    ...row,
    isStale:
      row.analysisInputHash !== hashWithJob(profile.versions, jobUpdatedAt),
    requirementChecks: row.requirementChecks.map((item) =>
      item.relatedExperienceId && !available.has(item.relatedExperienceId)
        ? { ...item, relatedExperienceId: null }
        : item,
    ),
    recommendedExperiences: row.recommendedExperiences.flatMap((item) => {
      const experience = available.get(item.experienceId);
      return experience ? [{ ...item, experience }] : [];
    }),
  };
}
