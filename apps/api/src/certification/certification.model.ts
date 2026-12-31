import {
  Field,
  GraphQLISODateTime,
  ID,
  InputType,
  Int,
  ObjectType,
} from '@nestjs/graphql';
import { GraphQLDate } from '@/experience/graphql-date.js';

@ObjectType()
export class Certification {
  @Field(() => ID) id!: string;
  @Field(() => String) name!: string;
  @Field(() => String, { nullable: true }) issuer!: string | null;
  @Field(() => String, { nullable: true }) scoreOrGrade!: string | null;
  @Field(() => GraphQLDate, { nullable: true }) acquiredAt!: string | null;
  @Field(() => GraphQLDate, { nullable: true }) expiresAt!: string | null;
  @Field(() => Int, { nullable: true }) daysUntilExpiry!: number | null;
  @Field(() => Boolean) isExpiringSoon!: boolean;
  @Field(() => GraphQLISODateTime) createdAt!: Date;
  @Field(() => GraphQLISODateTime) updatedAt!: Date;
}

@InputType()
export class CreateCertificationInput {
  @Field(() => String) name!: string;
  @Field(() => String, { nullable: true }) issuer?: string | null;
  @Field(() => String, { nullable: true }) scoreOrGrade?: string | null;
  @Field(() => GraphQLDate, { nullable: true }) acquiredAt?: string | null;
  @Field(() => GraphQLDate, { nullable: true }) expiresAt?: string | null;
}

@InputType()
export class UpdateCertificationInput {
  @Field(() => String, { nullable: true }) name?: string | null;
  @Field(() => String, { nullable: true }) issuer?: string | null;
  @Field(() => String, { nullable: true }) scoreOrGrade?: string | null;
  @Field(() => GraphQLDate, { nullable: true }) acquiredAt?: string | null;
  @Field(() => GraphQLDate, { nullable: true }) expiresAt?: string | null;
}
