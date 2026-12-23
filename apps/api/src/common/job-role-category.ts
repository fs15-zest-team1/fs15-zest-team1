import { registerEnumType } from '@nestjs/graphql';
import { JobRoleCategorySchema } from '@zest/shared';
import type { z } from 'zod';

export type JobRoleCategory = z.infer<typeof JobRoleCategorySchema>;

// Shared by APP and JOB; import this instead of registering the name again.
export const JobRoleCategoryEnum = JobRoleCategorySchema.enum;

registerEnumType(JobRoleCategoryEnum, { name: 'JobRoleCategory' });
