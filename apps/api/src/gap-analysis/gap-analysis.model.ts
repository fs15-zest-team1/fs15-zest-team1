import {
  Field,
  GraphQLISODateTime,
  ID,
  Int,
  ObjectType,
  registerEnumType,
} from '@nestjs/graphql';
import { RequirementCheckSchema } from '@zest/shared';
import {
  CompetencyAxisEnum,
  Experience,
  type CompetencyAxis,
} from '@/experience/experience.model.js';
import type { GapResult } from './gap-analysis.js';
import type { GapInput } from './gap-sources.js';

const RequirementType = RequirementCheckSchema.shape.requirementType.enum;
registerEnumType(RequirementType, { name: 'RequirementType' });

@ObjectType()
class RadarAxisScore {
  @Field(() => CompetencyAxisEnum) axis!: CompetencyAxis;
  @Field(() => Int) requiredScore!: number;
  @Field(() => Int) myScore!: number;
}

@ObjectType()
class RequirementCheck {
  @Field(() => RequirementType)
  requirementType!: GapResult['requirementChecks'][number]['requirementType'];
  @Field(() => String) requirementText!: string;
  @Field(() => Boolean) isMet!: boolean;
  @Field(() => String) evidenceSummary!: string;
  @Field(() => ID, { nullable: true }) relatedExperienceId!: string | null;
  @Field(() => String, { nullable: true }) defenseGuide!: string | null;
}

@ObjectType()
class RecommendedExperience {
  @Field(() => ID) experienceId!: string;
  @Field(() => Experience) experience!: GapInput['experiences'][number];
  @Field(() => Int) matchScore!: number;
  @Field(() => String) reason!: string;
}

@ObjectType()
export class JobGapAnalysis {
  @Field(() => ID) id!: string;
  @Field(() => ID) applicationId!: string;
  @Field(() => Int) overallFitScore!: number;
  @Field(() => [RadarAxisScore]) radarScores!: RadarAxisScore[];
  @Field(() => [RequirementCheck]) requirementChecks!: RequirementCheck[];
  @Field(() => [RecommendedExperience])
  recommendedExperiences!: RecommendedExperience[];
  @Field(() => String) analysisInputHash!: string;
  @Field(() => Boolean) isStale!: boolean;
  @Field(() => GraphQLISODateTime) analyzedAt!: Date;
  @Field(() => GraphQLISODateTime) updatedAt!: Date;
}

@ObjectType()
export class RunJobGapAnalysisPayload {
  @Field(() => JobGapAnalysis) gapAnalysis!: JobGapAnalysis;
  @Field(() => Int) remainingAiQuota!: number;
}
