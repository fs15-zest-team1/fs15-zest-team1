import { Args, ID, Mutation, Resolver } from '@nestjs/graphql';
import { Application } from '../application/application.model.js';
import {
  CurrentUser,
  RequireUser,
  type AuthUser,
} from '../common/auth/auth.decorators.js';
import { JobPosting } from './job-posting.model.js';
import { JobDeletionService } from './job-deletion.service.js';
import { JobRegistrationService } from './job-registration.service.js';
import { JobParsingService } from './job-parsing.service.js';
import { JobInputService } from './job-input.service.js';
import {
  CreateJobPostingInput,
  UpdateJobPostingInput,
  ExtractJobPostingUrlPayload,
  ParseJobPostingPayload,
} from './job-registration.model.js';

@RequireUser()
@Resolver(() => JobPosting)
export class JobPostingResolver {
  constructor(
    private input: JobInputService,
    private parser: JobParsingService,
    private registration: JobRegistrationService,
    private deletion: JobDeletionService,
  ) {}

  @Mutation(() => ExtractJobPostingUrlPayload)
  extractJobPostingUrl(
    @CurrentUser() user: AuthUser,
    @Args('url', { type: () => String }) url: string,
  ) {
    return this.input.extract(user.id, url);
  }

  @Mutation(() => ParseJobPostingPayload)
  parseJobPosting(
    @CurrentUser() user: AuthUser,
    @Args('rawContent', { type: () => String }) rawContent: string,
    @Args('sourceUrl', { type: () => String, nullable: true })
    sourceUrl?: string | null,
  ) {
    return this.parser.parse(user.id, rawContent, sourceUrl);
  }

  @Mutation(() => Application)
  createJobPosting(
    @CurrentUser() user: AuthUser,
    @Args('input', { type: () => CreateJobPostingInput })
    input: CreateJobPostingInput,
  ) {
    return this.registration.create(user.id, input);
  }

  @Mutation(() => Boolean)
  deleteJobPosting(
    @CurrentUser() user: AuthUser,
    @Args('id', { type: () => ID }) id: string,
  ) {
    return this.deletion.deleteJobPosting(user.id, id);
  }

  @Mutation(() => JobPosting)
  updateJobPosting(
    @CurrentUser() user: AuthUser,
    @Args('id', { type: () => ID }) id: string,
    @Args('input', { type: () => UpdateJobPostingInput })
    input: UpdateJobPostingInput,
  ) {
    return this.registration.update(user.id, id, input);
  }
}
