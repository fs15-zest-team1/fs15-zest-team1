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
import { z } from 'zod';
import { Application } from '../application/application.model.js';
import type { ApplicationRow } from '../application/application.repository.js';
import { calculateApplicationScheduleDDay } from '../application/application-schedule-date.js';
import { AppError, ErrorCode } from '../common/app-error.js';
import {
  CurrentUser,
  RequireUser,
  type AuthUser,
} from '../common/auth/auth.decorators.js';
import type { GqlContext } from '../common/gql-context.js';
import {
  ApplicationSchedule,
  CreateScheduleInput,
  DashboardSummary,
  ScheduleFilterInput,
  UpdateScheduleInput,
} from './schedule.model.js';
import type { ScheduleWithJob } from './schedule.repository.js';
import { ScheduleService } from './schedule.service.js';

function requireId(id: string, message: string): string {
  if (!z.guid().safeParse(id).success) {
    throw new AppError(ErrorCode.NOT_FOUND, message);
  }
  return id;
}

const requireScheduleId = (id: string) =>
  requireId(id, '일정을 찾을 수 없습니다.');

@RequireUser()
@Resolver(() => ApplicationSchedule)
export class ScheduleResolver {
  constructor(private readonly service: ScheduleService) {}

  @Query(() => [ApplicationSchedule])
  schedules(
    @CurrentUser() user: AuthUser,
    @Args('filter', { type: () => ScheduleFilterInput, nullable: true })
    filter?: ScheduleFilterInput | null,
  ) {
    if (filter?.applicationId) {
      requireId(filter.applicationId, '지원 건을 찾을 수 없습니다.');
    }
    return this.service.getSchedules(user.id, filter ?? undefined);
  }

  @Query(() => DashboardSummary)
  dashboardSummary(@CurrentUser() user: AuthUser) {
    return this.service.getDashboardSummary(user.id);
  }

  @Mutation(() => ApplicationSchedule)
  createSchedule(
    @CurrentUser() user: AuthUser,
    @Args('applicationId', { type: () => ID }) applicationId: string,
    @Args('input', { type: () => CreateScheduleInput })
    input: CreateScheduleInput,
  ) {
    return this.service.createSchedule(
      user.id,
      requireId(applicationId, '지원 건을 찾을 수 없습니다.'),
      input,
    );
  }

  @Mutation(() => ApplicationSchedule)
  updateSchedule(
    @CurrentUser() user: AuthUser,
    @Args('id', { type: () => ID }) id: string,
    @Args('input', { type: () => UpdateScheduleInput })
    input: UpdateScheduleInput,
  ) {
    return this.service.updateSchedule(user.id, requireScheduleId(id), input);
  }

  @Mutation(() => Boolean)
  deleteSchedule(
    @CurrentUser() user: AuthUser,
    @Args('id', { type: () => ID }) id: string,
  ) {
    return this.service.deleteSchedule(user.id, requireScheduleId(id));
  }

  @ResolveField(() => Int, { nullable: true })
  dDay(@Parent() schedule: ScheduleWithJob) {
    return calculateApplicationScheduleDDay(schedule.scheduledAt, new Date());
  }
}

@RequireUser()
@Resolver(() => Application)
export class ApplicationSchedulesResolver {
  @ResolveField(() => [ApplicationSchedule])
  schedules(
    @CurrentUser() user: AuthUser,
    @Parent() application: ApplicationRow,
    @Context() context: GqlContext,
  ) {
    return context.loaders.schedulesByApplication.load({
      userId: user.id,
      applicationId: application.id,
    });
  }
}
