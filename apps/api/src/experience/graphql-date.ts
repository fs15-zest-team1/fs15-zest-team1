import { Scalar, type CustomScalar } from '@nestjs/graphql';
import { Kind, type ValueNode } from 'graphql';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function parseDate(value: unknown): string {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    throw new TypeError('Date must be a YYYY-MM-DD string');
  }
  return value;
}

@Scalar('Date')
export class GraphQLDate implements CustomScalar<string, string> {
  description = 'YYYY-MM-DD calendar date';

  parseValue(value: unknown): string {
    return parseDate(value);
  }

  serialize(value: unknown): string {
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    return parseDate(value);
  }

  parseLiteral(ast: ValueNode): string {
    if (ast.kind !== Kind.STRING) {
      throw new TypeError('Date must be a YYYY-MM-DD string');
    }
    return parseDate(ast.value);
  }
}
