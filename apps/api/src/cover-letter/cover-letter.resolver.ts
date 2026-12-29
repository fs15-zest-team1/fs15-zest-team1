import {
  Args,
  ID,
  Int,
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
import {
  CoverLetter,
  CreateCoverLetterInput,
  UpdateCoverLetterInput,
} from './cover-letter.model.js';
import type { CoverLetterRow } from './cover-letter.repository.js';
import { CoverLetterService } from './cover-letter.service.js';

function requireId(id: string, message: string): string {
  if (!z.guid().safeParse(id).success) {
    throw new AppError(ErrorCode.NOT_FOUND, message);
  }
  return id;
}

const requireApplicationId = (id: string) =>
  requireId(id, '지원 건을 찾을 수 없습니다.');
const requireCoverLetterId = (id: string) =>
  requireId(id, '자기소개서를 찾을 수 없습니다.');

@RequireUser()
@Resolver(() => CoverLetter)
export class CoverLetterResolver {
  constructor(private readonly service: CoverLetterService) {}

  @Query(() => [CoverLetter])
  coverLetters(
    @CurrentUser() user: AuthUser,
    @Args('applicationId', { type: () => ID }) applicationId: string,
  ) {
    return this.service.getCoverLetters(
      user.id,
      requireApplicationId(applicationId),
    );
  }

  @Query(() => CoverLetter)
  coverLetter(
    @CurrentUser() user: AuthUser,
    @Args('id', { type: () => ID }) id: string,
  ) {
    return this.service.getCoverLetter(user.id, requireCoverLetterId(id));
  }

  @Mutation(() => CoverLetter)
  createCoverLetter(
    @CurrentUser() user: AuthUser,
    @Args('applicationId', { type: () => ID }) applicationId: string,
    @Args('input', { type: () => CreateCoverLetterInput })
    input: CreateCoverLetterInput,
  ) {
    return this.service.createCoverLetter(
      user.id,
      requireApplicationId(applicationId),
      input,
    );
  }

  @Mutation(() => CoverLetter)
  updateCoverLetter(
    @CurrentUser() user: AuthUser,
    @Args('id', { type: () => ID }) id: string,
    @Args('input', { type: () => UpdateCoverLetterInput })
    input: UpdateCoverLetterInput,
  ) {
    return this.service.updateCoverLetter(
      user.id,
      requireCoverLetterId(id),
      input,
    );
  }

  @Mutation(() => Boolean)
  deleteCoverLetter(
    @CurrentUser() user: AuthUser,
    @Args('id', { type: () => ID }) id: string,
  ) {
    return this.service.deleteCoverLetter(user.id, requireCoverLetterId(id));
  }

  // Array.from counts an emoji as one character, unlike String.length.
  @ResolveField(() => Int)
  charCountWithSpaces(@Parent() coverLetter: CoverLetterRow) {
    return Array.from(coverLetter.content).length;
  }

  @ResolveField(() => Int)
  charCountWithoutSpaces(@Parent() coverLetter: CoverLetterRow) {
    return Array.from(coverLetter.content.replace(/\s/g, '')).length;
  }
}
