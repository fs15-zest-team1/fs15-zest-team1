import { GraphQLError } from 'graphql';
import type { ErrorCode } from '@zest/shared';

export { ErrorCode } from '@zest/shared';

export class AppError extends GraphQLError {
  constructor(
    code: ErrorCode,
    message: string,
    extensions?: { fieldErrors?: Record<string, string> },
  ) {
    super(message, { extensions: { ...extensions, code } });
  }
}
