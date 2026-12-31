import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import {
  CurrentUser,
  RequireUser,
  type AuthUser,
} from '@/common/auth/auth.decorators.js';
import {
  Certification,
  CreateCertificationInput,
  UpdateCertificationInput,
} from './certification.model.js';
import { CertificationService } from './certification.service.js';

@Resolver(() => Certification)
export class CertificationResolver {
  constructor(private readonly service: CertificationService) {}

  @RequireUser()
  @Query(() => [Certification])
  certifications(@CurrentUser() user: AuthUser) {
    return this.service.getCertifications(user.id);
  }

  @RequireUser()
  @Mutation(() => Certification)
  createCertification(
    @CurrentUser() user: AuthUser,
    @Args('input') input: CreateCertificationInput,
  ) {
    return this.service.createCertification(user.id, input);
  }

  @RequireUser()
  @Mutation(() => Certification)
  updateCertification(
    @CurrentUser() user: AuthUser,
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateCertificationInput,
  ) {
    return this.service.updateCertification(user.id, id, input);
  }

  @RequireUser()
  @Mutation(() => Boolean)
  deleteCertification(
    @CurrentUser() user: AuthUser,
    @Args('id', { type: () => ID }) id: string,
  ) {
    return this.service.deleteCertification(user.id, id);
  }
}
