import { Controller, Get, Query, Res, UseFilters } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import {
  CurrentUser,
  RequireUser,
  type AuthUser,
} from '../common/auth/auth.decorators.js';
import { AppError, ErrorCode } from '../common/app-error.js';
import { RestErrorFilter } from '../common/rest-error.filter.js';
import { toIcsCalendar } from './schedule-ics.js';
import { ScheduleService } from './schedule.service.js';

const instant = z.iso
  .datetime({ offset: true })
  .transform((value) => new Date(value))
  .optional();
const querySchema = z.object({
  scheduleId: z.guid().optional(),
  applicationId: z.guid().optional(),
  from: instant,
  to: instant,
});

function parseQuery(query: unknown) {
  const result = querySchema.safeParse(query);
  if (result.success) return result.data;
  const field = result.error.issues[0].path[0];
  // 형식이 틀린 ID는 GraphQL과 같이 없는 대상으로 본다.
  if (field === 'scheduleId' || field === 'applicationId') {
    throw new AppError(ErrorCode.NOT_FOUND, '내보낼 대상을 찾을 수 없습니다.');
  }
  throw new AppError(
    ErrorCode.VALIDATION_ERROR,
    '조회 일시 형식을 확인해 주세요.',
  );
}

@RequireUser()
@UseFilters(RestErrorFilter)
@Controller('api/schedules')
export class ScheduleExportController {
  constructor(private readonly service: ScheduleService) {}

  @Get('export.ics')
  async export(
    @CurrentUser() user: AuthUser,
    @Query() query: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    const schedules = await this.service.getExportSchedules(
      user.id,
      parseQuery(query),
    );
    // @Header는 실패 응답에도 남으므로, 성공했을 때만 파일 헤더를 붙인다.
    res.set({
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'attachment; filename="zest-schedules.ics"',
      'Cache-Control': 'private, no-store',
    });
    return toIcsCalendar(schedules);
  }
}
