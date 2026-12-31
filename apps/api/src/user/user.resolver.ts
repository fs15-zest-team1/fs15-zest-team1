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
} from '@/common/auth/auth.decorators.js';
import { OAuthAccount, UpdateProfileInput, User } from './user.model.js';
import { hasValidAiConsent, UserService } from './user.service.js';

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

  @RequireUser()
  @Mutation(() => User)
  grantAiConsent(
    @CurrentUser() user: AuthUser,
    @Args('version') version: string,
  ) {
    return this.service.grantAiConsent(user.id, version);
  }

  @RequireUser()
  @Mutation(() => User)
  revokeAiConsent(@CurrentUser() user: AuthUser) {
    return this.service.revokeAiConsent(user.id);
  }

  @RequireAuth()
  @ResolveField(() => Boolean)
  hasValidAiConsent(@Parent() user: User) {
    return hasValidAiConsent(user);
  }

  @RequireAuth()
  @ResolveField(() => OAuthAccount, { nullable: true })
  oauthAccount(@Parent() user: User) {
    return this.service.getOAuthAccount(user.id);
  }
}
