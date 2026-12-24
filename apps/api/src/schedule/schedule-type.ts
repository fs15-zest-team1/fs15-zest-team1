import { scheduleType } from '../db/schema/applications.js';

export const SCHEDULE_TYPES = scheduleType.enumValues;
export type ScheduleType = (typeof SCHEDULE_TYPES)[number];
