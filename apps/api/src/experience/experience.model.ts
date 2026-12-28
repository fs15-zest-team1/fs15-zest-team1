import {
  Field,
  GraphQLISODateTime,
  ID,
  InputType,
  Int,
  ObjectType,
  registerEnumType,
} from '@nestjs/graphql';
import { GraphQLDate } from './graphql-date.js';
import { CompetencyAxisSchema } from '@zest/shared';
import type { z } from 'zod';
import {
  JobRoleCategoryEnum,
  type JobRoleCategory,
} from '../common/job-role-category.js';

export const COMPETENCY_AXES = CompetencyAxisSchema.options;
export type CompetencyAxis = z.infer<typeof CompetencyAxisSchema>;

export const CompetencyAxisEnum = CompetencyAxisSchema.enum;
registerEnumType(CompetencyAxisEnum, { name: 'CompetencyAxis' });

export const EXPERIENCE_SOURCE_TYPES = [
  'INTERVIEW_CHAT',
  'GITHUB',
  'PORTFOLIO_TEXT',
  'MANUAL',
] as const;
export type ExperienceSourceType = (typeof EXPERIENCE_SOURCE_TYPES)[number];

export const ExperienceSourceTypeEnum = Object.fromEntries(
  EXPERIENCE_SOURCE_TYPES.map((type) => [type, type]),
) as { [K in ExperienceSourceType]: K };
registerEnumType(ExperienceSourceTypeEnum, { name: 'ExperienceSourceType' });

@ObjectType()
export class Tag {
  @Field(() => ID) id!: string;
  @Field(() => String) name!: string;
  @Field(() => CompetencyAxisEnum) axis!: CompetencyAxis;
  @Field(() => JobRoleCategoryEnum, { nullable: true })
  targetCategory!: JobRoleCategory | null;
  @Field(() => String, { nullable: true }) description!: string | null;
  @Field(() => Boolean) isActive!: boolean;
  @Field(() => Int) displayOrder!: number;
}

@ObjectType()
export class ExperienceTagMapping {
  @Field(() => Tag) tag!: Tag;
  @Field(() => Boolean) isAiSuggested!: boolean;
  @Field(() => GraphQLISODateTime) createdAt!: Date;
}

@ObjectType()
export class ExperienceSourceMetadata {
  @Field(() => String, { nullable: true }) githubAuthor!: string | null;
  @Field(() => Boolean, { nullable: true }) isVerifiedOwner!: boolean | null;
  @Field(() => Int, { nullable: true }) analyzedPrCount!: number | null;
  @Field(() => Int, { nullable: true }) analyzedIssueCount!: number | null;
}

@ObjectType()
export class Experience {
  @Field(() => ID) id!: string;
  @Field(() => String) title!: string;
  @Field(() => String, { nullable: true }) roleTitle!: string | null;
  @Field(() => GraphQLDate, { nullable: true }) periodStart!: string | null;
  @Field(() => GraphQLDate, { nullable: true }) periodEnd!: string | null;
  @Field(() => Boolean) isOngoing!: boolean;
  @Field(() => [String]) toolsAndSkills!: string[];
  @Field(() => String) situation!: string;
  @Field(() => String) task!: string;
  @Field(() => String) action!: string;
  @Field(() => String) result!: string;
  @Field(() => ExperienceSourceTypeEnum) sourceType!: ExperienceSourceType;
  @Field(() => String, { nullable: true }) sourceUrl!: string | null;
  @Field(() => ExperienceSourceMetadata, { nullable: true })
  sourceMetadata!: ExperienceSourceMetadata | null;
  @Field(() => Int) citedCoverLetterCount!: number;
  @Field(() => Boolean) isDeleted!: boolean;
  @Field(() => GraphQLISODateTime) createdAt!: Date;
  @Field(() => GraphQLISODateTime) updatedAt!: Date;
}

@InputType()
export class ExperienceFilterInput {
  @Field(() => String, { nullable: true }) query?: string | null;
  @Field(() => [ID], { nullable: true }) tagIds?: string[] | null;
  @Field(() => CompetencyAxisEnum, { nullable: true })
  axis?: CompetencyAxis | null;
  @Field(() => ExperienceSourceTypeEnum, { nullable: true })
  sourceType?: ExperienceSourceType | null;
}

@InputType()
export class ExperienceTagInput {
  @Field(() => ID) tagId!: string;
  @Field(() => Boolean, { defaultValue: false }) isAiSuggested!: boolean;
}

@InputType()
export class CreateExperienceInput {
  @Field(() => String) title!: string;
  @Field(() => String, { nullable: true }) roleTitle?: string | null;
  @Field(() => GraphQLDate, { nullable: true }) periodStart?: string | null;
  @Field(() => GraphQLDate, { nullable: true }) periodEnd?: string | null;
  @Field(() => Boolean, { defaultValue: false }) isOngoing!: boolean;
  @Field(() => [String], { defaultValue: [] }) toolsAndSkills!: string[];
  @Field(() => String) situation!: string;
  @Field(() => String) task!: string;
  @Field(() => String) action!: string;
  @Field(() => String) result!: string;
  @Field(() => String, { nullable: true }) sourceUrl?: string | null;
  @Field(() => [ExperienceTagInput], { defaultValue: [] })
  tags!: ExperienceTagInput[];
  @Field(() => ID, { nullable: true }) connectCoverLetterId?: string | null;
}

@InputType()
export class UpdateExperienceInput {
  @Field(() => String, { nullable: true }) title?: string | null;
  @Field(() => String, { nullable: true }) roleTitle?: string | null;
  @Field(() => GraphQLDate, { nullable: true }) periodStart?: string | null;
  @Field(() => GraphQLDate, { nullable: true }) periodEnd?: string | null;
  @Field(() => Boolean, { nullable: true }) isOngoing?: boolean | null;
  @Field(() => [String], { nullable: true }) toolsAndSkills?: string[] | null;
  @Field(() => String, { nullable: true }) situation?: string | null;
  @Field(() => String, { nullable: true }) task?: string | null;
  @Field(() => String, { nullable: true }) action?: string | null;
  @Field(() => String, { nullable: true }) result?: string | null;
  @Field(() => String, { nullable: true }) sourceUrl?: string | null;
  @Field(() => [ExperienceTagInput], { nullable: true })
  tags?: ExperienceTagInput[] | null;
}

@InputType()
export class SuggestExperienceTagsInput {
  @Field(() => String) title!: string;
  @Field(() => String, { nullable: true }) roleTitle?: string | null;
  @Field(() => [String], { defaultValue: [] }) toolsAndSkills!: string[];
  @Field(() => String) situation!: string;
  @Field(() => String) task!: string;
  @Field(() => String) action!: string;
  @Field(() => String) result!: string;
}

@ObjectType()
export class SuggestExperienceTagsPayload {
  @Field(() => [Tag]) suggestedTags!: Tag[];
  @Field(() => Int) remainingAiQuota!: number;
}
