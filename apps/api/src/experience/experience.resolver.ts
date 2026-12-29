import {
  Args,
  Context,
  ID,
  Int,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import {
  CurrentUser,
  Public,
  RequireUser,
  type AuthUser,
} from '../common/auth/auth.decorators.js';
import type { GqlContext } from '../common/gql-context.js';
import {
  CreateExperienceInput,
  Experience,
  ExperienceFilterInput,
  ExperienceTagMapping,
  ExtractGithubExperienceInput,
  ExtractGithubExperiencePayload,
  StarInterviewChatInput,
  StarInterviewChatPayload,
  SuggestExperienceTagsInput,
  SuggestExperienceTagsPayload,
  Tag,
  UpdateExperienceInput,
  type CompetencyAxis,
} from './experience.model.js';
import type { ExperienceRow } from './experience.repository.js';
import { ExperienceService } from './experience.service.js';
import {
  JobRoleCategoryEnum,
  type JobRoleCategory,
} from '../common/job-role-category.js';
import { CompetencyAxisEnum } from './experience.model.js';

@Resolver(() => Experience)
export class ExperienceResolver {
  constructor(private readonly service: ExperienceService) {}

  @RequireUser()
  @Query(() => Experience)
  experience(
    @CurrentUser() user: AuthUser,
    @Args('id', { type: () => ID }) id: string,
  ) {
    return this.service.getExperience(user.id, id);
  }

  @RequireUser()
  @Query(() => [Experience])
  experiences(
    @CurrentUser() user: AuthUser,
    @Args('filter', { type: () => ExperienceFilterInput, nullable: true })
    filter?: ExperienceFilterInput | null,
  ) {
    return this.service.getExperiences(user.id, filter);
  }

  @RequireUser()
  @Mutation(() => Experience)
  createExperience(
    @CurrentUser() user: AuthUser,
    @Args('input') input: CreateExperienceInput,
    @Args('extractionToken', { type: () => String, nullable: true })
    extractionToken?: string | null,
  ) {
    return this.service.createExperience(user.id, input, extractionToken);
  }

  @RequireUser()
  @Mutation(() => Experience)
  updateExperience(
    @CurrentUser() user: AuthUser,
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateExperienceInput,
  ) {
    return this.service.updateExperience(user.id, id, input);
  }

  @RequireUser()
  @Mutation(() => Boolean)
  deleteExperience(
    @CurrentUser() user: AuthUser,
    @Args('id', { type: () => ID }) id: string,
  ) {
    return this.service.deleteExperience(user.id, id);
  }

  @RequireUser()
  @Mutation(() => StarInterviewChatPayload)
  chatStarInterview(
    @CurrentUser() user: AuthUser,
    @Args('input') input: StarInterviewChatInput,
  ) {
    return this.service.chatStarInterview(user.id, input);
  }

  @RequireUser()
  @Mutation(() => ExtractGithubExperiencePayload)
  extractGithubExperience(
    @CurrentUser() user: AuthUser,
    @Args('input') input: ExtractGithubExperienceInput,
  ) {
    return this.service.extractGithubExperience(user.id, input);
  }

  @RequireUser()
  @Mutation(() => SuggestExperienceTagsPayload)
  suggestExperienceTags(
    @CurrentUser() user: AuthUser,
    @Args('input') input: SuggestExperienceTagsInput,
  ) {
    return this.service.suggestExperienceTags(user.id, input);
  }

  @ResolveField(() => [ExperienceTagMapping])
  tags(@Parent() experience: ExperienceRow, @Context() context: GqlContext) {
    return context.loaders.tagsByExperienceId.load(experience.id);
  }

  @ResolveField(() => Int)
  citedCoverLetterCount() {
    return 0;
  }

  @ResolveField(() => Boolean)
  isDeleted(@Parent() experience: ExperienceRow) {
    return experience.deletedAt !== null;
  }
}

@Resolver(() => Tag)
export class TagResolver {
  constructor(private readonly service: ExperienceService) {}

  @Public()
  @Query(() => [Tag])
  tags(
    @Args('onlyActive', {
      type: () => Boolean,
      nullable: true,
      defaultValue: true,
    })
    onlyActive?: boolean | null,
    @Args('axis', { type: () => CompetencyAxisEnum, nullable: true })
    axis?: CompetencyAxis | null,
    @Args('targetCategory', {
      type: () => JobRoleCategoryEnum,
      nullable: true,
    })
    targetCategory?: JobRoleCategory | null,
  ) {
    return this.service.listTags({ onlyActive, axis, targetCategory });
  }
}
