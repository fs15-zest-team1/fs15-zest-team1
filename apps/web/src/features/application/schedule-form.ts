import type {
  CreateScheduleInput,
  ScheduleType,
  UpdateScheduleInput,
} from '@/gql/graphql';
import { formatKstTime, fromKstInput, toKstDateKey } from './date';
import type { ApplicationScheduleData } from './detail-types';

// 길이 제한은 02_ERD 3.3의 컬럼 크기를 따른다.
export const TITLE_MAX = 150;
export const LOCATION_MAX = 500;

export type ScheduleFormValues = {
  scheduleType: ScheduleType | '';
  title: string;
  date: string;
  time: string;
  locationOrLink: string;
  memo: string;
  isCompleted: boolean;
};

export type ScheduleFormErrors = Partial<
  Record<'scheduleType' | 'title' | 'time' | 'locationOrLink', string>
>;

export function toFormValues(
  schedule?: ApplicationScheduleData,
): ScheduleFormValues {
  const at = schedule?.scheduledAt as string | null | undefined;
  return {
    scheduleType: schedule?.scheduleType ?? '',
    title: schedule?.title ?? '',
    date: at ? toKstDateKey(at) : '',
    time: at ? formatKstTime(at) : '',
    locationOrLink: schedule?.locationOrLink ?? '',
    memo: schedule?.memo ?? '',
    isCompleted: schedule?.isCompleted ?? false,
  };
}

export function validateSchedule(
  values: ScheduleFormValues,
): ScheduleFormErrors {
  const errors: ScheduleFormErrors = {};
  const title = values.title.trim();
  if (!values.scheduleType) errors.scheduleType = '일정 유형을 선택해 주세요.';
  if (!title) errors.title = '일정 이름을 입력해 주세요.';
  else if (Array.from(title).length > TITLE_MAX)
    errors.title = `${TITLE_MAX}자 이하로 입력해 주세요.`;
  if (values.date && !values.time)
    errors.time = '날짜를 정했다면 시간도 입력해 주세요.';
  if (Array.from(values.locationOrLink).length > LOCATION_MAX)
    errors.locationOrLink = `${LOCATION_MAX}자 이하로 입력해 주세요.`;
  return errors;
}

/** validateSchedule을 통과한 값만 넘긴다. */
export function toCreateInput(values: ScheduleFormValues): CreateScheduleInput {
  return {
    scheduleType: values.scheduleType as ScheduleType,
    title: values.title.trim(),
    scheduledAt: values.date ? fromKstInput(values.date, values.time) : null,
    locationOrLink: values.locationOrLink.trim() || null,
    memo: values.memo.trim() || null,
  };
}

/**
 * 일시를 바꾸지 않았으면 원래 값을 보내지 않는다(초 단위 보존).
 * 바꿨다면 종료 일시는 기간을 유지해 옮기고, 일시 미정이면 비운다.
 */
export function toUpdateInput(
  values: ScheduleFormValues,
  schedule: ApplicationScheduleData,
): UpdateScheduleInput {
  const { scheduledAt, ...rest } = toCreateInput(values);
  const input: UpdateScheduleInput = {
    ...rest,
    isCompleted: values.isCompleted,
  };
  const before = toFormValues(schedule);
  if (values.date === before.date && values.time === before.time) return input;

  input.scheduledAt = scheduledAt;
  if (schedule.endsAt) {
    input.endsAt =
      scheduledAt && schedule.scheduledAt
        ? new Date(
            Date.parse(scheduledAt as string) +
              Date.parse(schedule.endsAt as string) -
              Date.parse(schedule.scheduledAt as string),
          ).toISOString()
        : null;
  }
  return input;
}
