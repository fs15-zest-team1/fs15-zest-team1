import {
  Field,
  GraphQLISODateTime,
  ID,
  InputType,
  Int,
  ObjectType,
} from '@nestjs/graphql';

// citedExperiences joins with CL-02 and latestFactCheck with CL-03 (P1).
@ObjectType()
export class CoverLetter {
  @Field(() => ID) id!: string;
  @Field(() => ID) applicationId!: string;
  @Field(() => Int) questionOrder!: number;
  @Field(() => String) questionText!: string;
  @Field(() => Int) charLimit!: number;
  @Field(() => Boolean) includeSpaces!: boolean;
  @Field(() => String) content!: string;
  @Field(() => Int) charCountWithSpaces!: number;
  @Field(() => Int) charCountWithoutSpaces!: number;
  @Field(() => Int) nextCitationNumber!: number;
  @Field(() => Boolean) isAiDraft!: boolean;
  @Field(() => Int) generationCount!: number;
  @Field(() => GraphQLISODateTime) createdAt!: Date;
  @Field(() => GraphQLISODateTime) updatedAt!: Date;
}

// experienceIds joins with CL-02.
@InputType()
export class CreateCoverLetterInput {
  @Field(() => String) questionText!: string;
  @Field(() => Int, { nullable: true }) questionOrder?: number | null;
  @Field(() => Int, { nullable: true, defaultValue: 700 })
  charLimit?: number | null;
  @Field(() => Boolean, { nullable: true, defaultValue: true })
  includeSpaces?: boolean | null;
}

// An omitted field keeps the stored value; an explicit null is rejected.
@InputType()
export class UpdateCoverLetterInput {
  @Field(() => String, { nullable: true }) questionText?: string | null;
  @Field(() => Int, { nullable: true }) questionOrder?: number | null;
  @Field(() => Int, { nullable: true }) charLimit?: number | null;
  @Field(() => Boolean, { nullable: true }) includeSpaces?: boolean | null;
  @Field(() => String, { nullable: true }) content?: string | null;
  @Field(() => Boolean, { nullable: true }) isAiDraft?: boolean | null;
}
