import {
  Field,
  ID,
  InputType,
  ObjectType,
  registerEnumType,
} from '@nestjs/graphql';
import {
  JobRoleCategoryEnum,
  type JobRoleCategory,
} from '@/common/job-role-category.js';

export const OAuthProviderEnum = {
  GOOGLE: 'GOOGLE',
  GITHUB: 'GITHUB',
} as const;
export type OAuthProvider = keyof typeof OAuthProviderEnum;

registerEnumType(OAuthProviderEnum, { name: 'OAuthProvider' });

@ObjectType()
export class OAuthAccount {
  @Field(() => OAuthProviderEnum) provider!: OAuthProvider;
  @Field(() => String, { nullable: true }) providerUsername!: string | null;
  @Field() createdAt!: Date;
}

@ObjectType()
export class User {
  @Field(() => ID) id!: string;
  @Field() email!: string;
  @Field() nickname!: string;
  @Field() role!: string;
  @Field(() => JobRoleCategoryEnum) preferredCategory!: JobRoleCategory;
  @Field(() => String, { nullable: true }) githubUsername!: string | null;
  @Field(() => Date, { nullable: true }) aiConsentAt!: Date | null;
  @Field(() => String, { nullable: true }) aiConsentVersion!: string | null;
}

@InputType()
export class UpdateProfileInput {
  @Field(() => String, { nullable: true }) nickname?: string | null;
  @Field(() => JobRoleCategoryEnum, { nullable: true })
  preferredCategory?: JobRoleCategory | null;
  @Field(() => String, { nullable: true }) githubUsername?: string | null;
}
