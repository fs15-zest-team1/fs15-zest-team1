import { GraphQLError } from 'graphql';
import type { ErrorCode } from '@zest/shared';

export { ErrorCode } from '@zest/shared';

export class AppError extends GraphQLError {
  constructor(
    code: ErrorCode,
    message: string,
    extensions?: {
      fieldErrors?: Record<string, string>;
      quotaLimit?: number;
      quotaUsed?: number;
      quotaResetAt?: string;
      requiredVersion?: string;
    },
  ) {
    super(message, { extensions: { ...extensions, code } });
  }
}
