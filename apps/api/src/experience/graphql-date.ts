import { Scalar, type CustomScalar } from '@nestjs/graphql';
import { GraphQLError, Kind, type ValueNode } from 'graphql';
import { z } from 'zod';

const calendarDate = z.iso.date();

export function isCalendarDate(value: string): boolean {
  return calendarDate.safeParse(value).success && value.slice(0, 4) !== '0000';
}

function parseDate(value: unknown): string {
  if (typeof value !== 'string' || !isCalendarDate(value)) {
    throw new GraphQLError('날짜는 YYYY-MM-DD 형식이어야 합니다.', {
      extensions: { code: 'VALIDATION_ERROR' },
    });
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
      throw new GraphQLError('날짜는 YYYY-MM-DD 형식이어야 합니다.', {
        extensions: { code: 'VALIDATION_ERROR' },
      });
    }
    return parseDate(ast.value);
  }
}
