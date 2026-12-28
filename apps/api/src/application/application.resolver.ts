import {
  Args,
  Context,
  ID,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { z } from 'zod';
import { AppError, ErrorCode } from '../common/app-error.js';
import {
  CurrentUser,
  RequireUser,
  type AuthUser,
} from '../common/auth/auth.decorators.js';
import type { GqlContext } from '../common/gql-context.js';
import { JobPosting } from '../job-posting/job-posting.model.js';
import { isClosedApplicationStatus } from './application-status.js';
import type { ApplicationStatus } from './application-status.js';
import {
  Application,
  ApplicationFilterInput,
  ApplicationStats,
  ApplicationStatusEnum,
  ApplicationStatusHistory,
} from './application.model.js';
import type {
  ApplicationRow,
  ListedApplicationRow,
} from './application.repository.js';
import {
  ApplicationService,
  ApplicationStateError,
} from './application.service.js';

// A malformed ID cannot name an application; without this check PostgreSQL
// rejects it and the client would see an internal error.
function requireApplicationId(id: string): string {
  if (!z.guid().safeParse(id).success) {
    throw new AppError(ErrorCode.NOT_FOUND, '지원 건을 찾을 수 없습니다.');
  }
  return id;
}

@RequireUser()
@Resolver(() => Application)
export class ApplicationResolver {
  constructor(private readonly service: ApplicationService) {}

  @Query(() => Application)
  application(
    @CurrentUser() user: AuthUser,
    @Args('id', { type: () => ID }) id: string,
  ) {
    return this.service.getApplication(user.id, requireApplicationId(id));
  }

  @Query(() => [Application])
  applications(
    @CurrentUser() user: AuthUser,
    @Args('filter', { type: () => ApplicationFilterInput, nullable: true })
    filter?: ApplicationFilterInput | null,
  ) {
    return this.service.getApplications(user.id, filter ?? undefined);
  }

  @Query(() => ApplicationStats)
  applicationStats(@CurrentUser() user: AuthUser) {
    return this.service.getApplicationStats(user.id);
  }

  @Mutation(() => Application)
  async transitionApplicationStatus(
    @CurrentUser() user: AuthUser,
    @Args('id', { type: () => ID }) id: string,
    @Args('toStatus', { type: () => ApplicationStatusEnum })
    toStatus: ApplicationStatus,
    @Args('memo', { type: () => String, nullable: true }) memo?: string | null,
  ) {
    try {
      return await this.service.transitionApplicationStatus(
        user.id,
        requireApplicationId(id),
        toStatus,
        memo ?? null,
      );
    } catch (error) {
      if (error instanceof ApplicationStateError) {
        throw new AppError(
          ErrorCode.INVALID_STATE_TRANSITION,
          '종료된 지원 건은 종료 직전 상태로만 정정할 수 있습니다.',
        );
      }
      throw error;
    }
  }

  @Mutation(() => Application)
  updateApplicationNotes(
    @CurrentUser() user: AuthUser,
    @Args('id', { type: () => ID }) id: string,
    @Args('notes', { type: () => String, nullable: true })
    notes?: string | null,
  ) {
    // Only an explicit null clears the notes; an omitted argument must not.
    if (notes === undefined) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, 'notes를 전달해 주세요.');
    }
    return this.service.updateApplicationNotes(
      user.id,
      requireApplicationId(id),
      notes,
    );
  }

  @ResolveField(() => Boolean)
  isClosed(@Parent() application: ApplicationRow) {
    return isClosedApplicationStatus(application.currentStatus);
  }

  // The loader, not this module, depends on JOB: module imports stay JOB → APP.
  @ResolveField(() => JobPosting)
  async jobPosting(
    @CurrentUser() user: AuthUser,
    @Parent() application: ApplicationRow | ListedApplicationRow,
    @Context() context: GqlContext,
  ) {
    // The list already carries its postings.
    if ('jobPosting' in application) return application.jobPosting;
    const posting = await context.loaders.jobPostingById.load({
      userId: user.id,
      jobPostingId: application.jobPostingId,
    });
    if (!posting) {
      throw new AppError(ErrorCode.NOT_FOUND, '공고를 찾을 수 없습니다.');
    }
    return posting;
  }

  @ResolveField(() => [ApplicationStatusHistory])
  statusHistories(
    @CurrentUser() user: AuthUser,
    @Parent() application: ApplicationRow,
    @Context() context: GqlContext,
  ) {
    return context.loaders.statusHistoriesByApplication.load({
      userId: user.id,
      applicationId: application.id,
    });
  }
}
