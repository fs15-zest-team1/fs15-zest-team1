import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import {
  Public,
  RequireUser,
  CurrentUser,
  type AuthUser,
} from '@/common/auth/auth.decorators.js';
import {
  PublicJobPosting,
  PublicJobPostingConnection,
  PublicJobPostingFilterInput,
} from './public-job.model.js';
import { Application } from '@/application/application.model.js';
import { PublicJobService } from './public-job.service.js';

@Resolver()
export class PublicJobResolver {
  constructor(private readonly service: PublicJobService) {}
  @RequireUser()
  @Mutation(() => Application)
  importPublicJobPosting(
    @Args('externalJobId', { type: () => ID }) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.importPosting(user.id, id);
  }

  @Public()
  @Query(() => PublicJobPostingConnection)
  publicJobPostings(
    @Args('filter', { type: () => PublicJobPostingFilterInput, nullable: true })
    filter: PublicJobPostingFilterInput | null,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.service.list(
      filter ?? {},
      user?.role === 'USER' ? user.id : undefined,
    );
  }
  @Public()
  @Query(() => PublicJobPosting)
  publicJobPosting(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.service.detail(id, user?.role === 'USER' ? user.id : undefined);
  }
}
