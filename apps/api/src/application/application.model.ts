import {
  Field,
  GraphQLISODateTime,
  ID,
  InputType,
  Int,
  ObjectType,
  registerEnumType,
} from '@nestjs/graphql';
import {
  JobRoleCategoryEnum,
  type JobRoleCategory,
} from '../common/job-role-category.js';
import {
  APPLICATION_STATUSES,
  type ApplicationStatus,
} from './application-status.js';

export const ApplicationStatusEnum = Object.fromEntries(
  APPLICATION_STATUSES.map((status) => [status, status]),
) as { [K in ApplicationStatus]: K };

registerEnumType(ApplicationStatusEnum, { name: 'ApplicationStatus' });

@ObjectType()
export class ApplicationStatusHistory {
  @Field(() => ID) id!: string;
  @Field(() => ID) applicationId!: string;
  @Field(() => ApplicationStatusEnum, { nullable: true })
  fromStatus!: ApplicationStatus | null;
  @Field(() => ApplicationStatusEnum) toStatus!: ApplicationStatus;
  @Field(() => String, { nullable: true }) memo!: string | null;
  @Field(() => GraphQLISODateTime) changedAt!: Date;
}

// Cross-domain fields (jobPosting, gapAnalysis, coverLetters, interviews) are
// added when their GraphQL types exist. schedules is resolved in schedule/.
@ObjectType()
export class Application {
  @Field(() => ID) id!: string;
  @Field(() => ApplicationStatusEnum) currentStatus!: ApplicationStatus;
  @Field(() => GraphQLISODateTime, { nullable: true }) appliedAt!: Date | null;
  @Field(() => GraphQLISODateTime, { nullable: true }) closedAt!: Date | null;
  @Field(() => String, { nullable: true }) notes!: string | null;
  @Field(() => GraphQLISODateTime) createdAt!: Date;
  @Field(() => GraphQLISODateTime) updatedAt!: Date;
}

@InputType()
export class ApplicationFilterInput {
  @Field(() => ApplicationStatusEnum, { nullable: true })
  status?: ApplicationStatus | null;
  @Field(() => JobRoleCategoryEnum, { nullable: true })
  roleCategory?: JobRoleCategory | null;
  @Field(() => String, { nullable: true }) query?: string | null;
}

@ObjectType()
export class ApplicationStatusCount {
  @Field(() => ApplicationStatusEnum) status!: ApplicationStatus;
  @Field(() => Int) count!: number;
}

@ObjectType()
export class ApplicationStats {
  @Field(() => Int) totalCount!: number;
  @Field(() => Int) activeCount!: number;
  @Field(() => Int) closedCount!: number;
  @Field(() => [ApplicationStatusCount]) byStatus!: ApplicationStatusCount[];
}
