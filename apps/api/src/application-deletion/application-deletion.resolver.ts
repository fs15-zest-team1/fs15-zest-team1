import { Args, ID, Mutation, Resolver } from '@nestjs/graphql';
import {
  CurrentUser,
  RequireUser,
  type AuthUser,
} from '../common/auth/auth.decorators.js';
import { ApplicationDeletionService } from './application-deletion.service.js';

@RequireUser()
@Resolver()
export class ApplicationDeletionResolver {
  constructor(private readonly service: ApplicationDeletionService) {}

  @Mutation(() => Boolean)
  deleteApplication(
    @CurrentUser() user: AuthUser,
    @Args('id', { type: () => ID }) id: string,
  ) {
    return this.service.deleteApplication(user.id, id);
  }
}
