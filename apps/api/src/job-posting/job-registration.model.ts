import {
  Field,
  GraphQLISODateTime,
  ID,
  InputType,
  Int,
  ObjectType,
  PartialType,
} from '@nestjs/graphql';
import {
  JobRoleCategoryEnum,
  type JobRoleCategory,
} from '../common/job-role-category.js';

@InputType({ isAbstract: true })
class PostingFields {
  @Field(() => String) companyName!: string;
  @Field(() => String) positionTitle!: string;
  @Field(() => JobRoleCategoryEnum) roleCategory!: JobRoleCategory;
  @Field(() => String, { nullable: true }) sourceUrl?: string | null;
  @Field(() => String) rawContent!: string;
  @Field(() => [String]) requiredSkills!: string[];
  @Field(() => [String]) mainTasks!: string[];
  @Field(() => [String]) qualifications!: string[];
  @Field(() => [String]) preferredQualifications!: string[];
  @Field(() => GraphQLISODateTime, { nullable: true }) deadlineAt?: Date | null;
}

@InputType()
export class UpdateJobPostingInput extends PartialType(PostingFields) {}

@InputType()
export class CreateJobPostingInput extends PostingFields {
  @Field(() => ID) clientRequestId!: string;
  @Field(() => JobRoleCategoryEnum, { defaultValue: 'DEV' })
  declare roleCategory: JobRoleCategory;
  @Field(() => [String], { defaultValue: [] }) declare requiredSkills: string[];
  @Field(() => [String], { defaultValue: [] }) declare mainTasks: string[];
  @Field(() => [String], { defaultValue: [] }) declare qualifications: string[];
  @Field(() => [String], { defaultValue: [] })
  declare preferredQualifications: string[];
}

@ObjectType({ isAbstract: true })
class UrlHint {
  @Field(() => Boolean) isDuplicateUrl!: boolean;
  @Field(() => ID, { nullable: true }) existingApplicationId!: string | null;
}

@ObjectType()
export class ExtractJobPostingUrlPayload extends UrlHint {
  @Field(() => String) url!: string;
  @Field(() => String) extractedText!: string;
  @Field(() => Int) characterCount!: number;
}

@ObjectType()
class JobPostingDraft {
  @Field(() => String) companyName!: string;
  @Field(() => String) positionTitle!: string;
  @Field(() => JobRoleCategoryEnum) roleCategory!: JobRoleCategory;
  @Field(() => [String]) requiredSkills!: string[];
  @Field(() => [String]) mainTasks!: string[];
  @Field(() => [String]) qualifications!: string[];
  @Field(() => [String]) preferredQualifications!: string[];
  @Field(() => GraphQLISODateTime, { nullable: true }) deadlineAt!: Date | null;
}

@ObjectType()
export class ParseJobPostingPayload extends UrlHint {
  @Field(() => JobPostingDraft) draft!: JobPostingDraft;
  @Field(() => Int) remainingAiQuota!: number;
}
