import {
  Args,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import {
  CurrentUser,
  RequireAuth,
  RequireUser,
  type AuthUser,
} from '../common/auth/auth.decorators.js';
import { OAuthAccount, UpdateProfileInput, User } from './user.model.js';
import { UserService } from './user.service.js';

@Resolver(() => User)
export class UserResolver {
  constructor(private service: UserService) {}

  @RequireAuth()
  @Query(() => User)
  me(@CurrentUser() user: AuthUser) {
    return this.service.getMe(user.id);
  }

  @RequireUser()
  @Mutation(() => User)
  updateProfile(
    @CurrentUser() user: AuthUser,
    @Args('input', { type: () => UpdateProfileInput })
    input: UpdateProfileInput,
  ) {
    return this.service.updateProfile(user.id, input);
  }

  @RequireAuth()
  @ResolveField(() => OAuthAccount, { nullable: true })
  oauthAccount(@Parent() user: User) {
    return this.service.getOAuthAccount(user.id);
  }
}
