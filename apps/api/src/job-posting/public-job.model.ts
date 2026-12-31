import {
  Field,
  ID,
  InputType,
  Int,
  ObjectType,
  GraphQLISODateTime,
} from '@nestjs/graphql';
import {
  JobRoleCategoryEnum,
  type JobRoleCategory,
} from '@/common/job-role-category.js';

@ObjectType()
export class PublicJobPosting {
  @Field(() => ID) id!: string;
  @Field(() => String) sourceApi!: string;
  @Field(() => String) externalId!: string;
  @Field(() => String) companyName!: string;
  @Field(() => String) title!: string;
  @Field(() => JobRoleCategoryEnum, { nullable: true })
  roleCategory!: JobRoleCategory | null;
  @Field(() => String, { nullable: true }) location!: string | null;
  @Field(() => String, { nullable: true }) employmentType!: string | null;
  @Field(() => GraphQLISODateTime, { nullable: true }) deadlineAt!: Date | null;
  @Field(() => String, { nullable: true }) originalUrl!: string | null;
  @Field(() => String, { nullable: true }) summaryText!: string | null;
  @Field(() => GraphQLISODateTime) syncedAt!: Date;
  @Field(() => ID, { nullable: true }) importedApplicationId!: string | null;
}

@InputType()
export class PublicJobPostingFilterInput {
  @Field(() => JobRoleCategoryEnum, { nullable: true })
  roleCategory?: JobRoleCategory;
  @Field(() => String, { nullable: true }) query?: string;
  @Field(() => String, { nullable: true }) sourceApi?: string;
  @Field(() => Boolean, { nullable: true, defaultValue: false })
  includeExpired?: boolean;
  @Field(() => String, { nullable: true }) cursor?: string;
  @Field(() => Int, { nullable: true, defaultValue: 20 }) limit?: number;
}

@ObjectType()
export class PublicJobPostingConnection {
  @Field(() => [PublicJobPosting]) items!: PublicJobPosting[];
  @Field(() => String, { nullable: true }) nextCursor!: string | null;
  @Field(() => Boolean) hasNextPage!: boolean;
}
