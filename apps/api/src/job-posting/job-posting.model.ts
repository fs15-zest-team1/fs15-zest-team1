import { Field, GraphQLISODateTime, ID, ObjectType } from '@nestjs/graphql';
import {
  JobRoleCategoryEnum,
  type JobRoleCategory,
} from '../common/job-role-category.js';

@ObjectType()
export class JobPosting {
  @Field(() => ID) id!: string;
  @Field(() => ID, { nullable: true }) externalJobId!: string | null;
  @Field(() => String) companyName!: string;
  @Field(() => String) positionTitle!: string;
  @Field(() => JobRoleCategoryEnum) roleCategory!: JobRoleCategory;
  @Field(() => String, { nullable: true }) sourceUrl!: string | null;
  @Field(() => String) rawContent!: string;
  @Field(() => [String]) requiredSkills!: string[];
  @Field(() => [String]) mainTasks!: string[];
  @Field(() => [String]) qualifications!: string[];
  @Field(() => [String]) preferredQualifications!: string[];
  @Field(() => GraphQLISODateTime, { nullable: true }) deadlineAt!: Date | null;
  @Field(() => GraphQLISODateTime) createdAt!: Date;
  @Field(() => GraphQLISODateTime) updatedAt!: Date;
}
