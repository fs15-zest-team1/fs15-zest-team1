import {
  Context,
  Parent,
  ResolveField,
  Args,
  ID,
  Info,
  Mutation,
  Query,
  Resolver,
} from '@nestjs/graphql';
import type { GraphQLResolveInfo } from 'graphql';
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
    @Info() info: GraphQLResolveInfo,
  ) {
    const loader = context.loaders.gapByApplication;
    const key = { userId: user.id, applicationId: parent.id };
    // A preceding mutation field may have changed the result or its inputs.
    if (info.operation.operation === 'mutation') loader.clear(key);
    return loader.load(key);
  }
}
