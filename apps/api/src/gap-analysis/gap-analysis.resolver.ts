import {
  Context,
  Parent,
  ResolveField,
  Args,
  ID,
  Mutation,
  Query,
  Resolver,
} from '@nestjs/graphql';
import { Application } from '@/application/application.model.js';
import type { GqlContext } from '@/common/gql-context.js';
import {
  CurrentUser,
  RequireUser,
  type AuthUser,
} from '@/common/auth/auth.decorators.js';
import {
  JobGapAnalysis,
  RunJobGapAnalysisPayload,
} from './gap-analysis.model.js';
import { GapAnalysisService } from './gap-analysis.service.js';

@RequireUser()
@Resolver(() => JobGapAnalysis)
export class GapAnalysisResolver {
  constructor(private readonly service: GapAnalysisService) {}

  @Query(() => JobGapAnalysis, { nullable: true })
  jobGapAnalysis(
    @CurrentUser() user: AuthUser,
    @Args('applicationId', { type: () => ID }) applicationId: string,
  ): Promise<JobGapAnalysis | null> {
    return this.service.get(user.id, applicationId);
  }

  @Mutation(() => RunJobGapAnalysisPayload)
  runJobGapAnalysis(
    @CurrentUser() user: AuthUser,
    @Args('applicationId', { type: () => ID }) applicationId: string,
  ): Promise<RunJobGapAnalysisPayload> {
    return this.service.run(user.id, applicationId);
  }
}

@RequireUser()
@Resolver(() => Application)
export class ApplicationGapResolver {
  @ResolveField(() => JobGapAnalysis, { nullable: true })
  gapAnalysis(
    @CurrentUser() user: AuthUser,
    @Parent() parent: Application,
    @Context() context: GqlContext,
  ) {
    return context.loaders.gapByApplication.load({
      userId: user.id,
      applicationId: parent.id,
    });
  }
}
