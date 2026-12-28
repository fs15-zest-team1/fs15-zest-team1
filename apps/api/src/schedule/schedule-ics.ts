import type { ScheduleWithJob } from './schedule.repository.js';

// RFC 5545. 일시는 UTC로 적어 캘린더 앱이 각자 시간대로 바꿔 보여 준다.
const utc = (date: Date) =>
  date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');

const escapeText = (value: string) =>
  value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
    // 남은 제어 문자는 TEXT 값에 쓸 수 없다.
    // oxlint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '');

// 한 줄은 75옥텟 이하로 접고, 글자 중간은 자르지 않는다.
function fold(line: string): string {
  let folded = '';
  let size = 0;
  for (const char of line) {
    const bytes = Buffer.byteLength(char);
    if (size + bytes > 75) {
      folded += '\r\n ';
      size = 1;
    }
    folded += char;
    size += bytes;
  }
  return folded;
}

function toEvent(schedule: ScheduleWithJob, now: Date): string[] {
  const { scheduledAt, endsAt, locationOrLink } = schedule;
  if (!scheduledAt) return [];
  return [
    'BEGIN:VEVENT',
    `UID:${schedule.id}@zest`,
    `DTSTAMP:${utc(now)}`,
    `LAST-MODIFIED:${utc(schedule.updatedAt)}`,
    `DTSTART:${utc(scheduledAt)}`,
    // DTEND는 시작보다 뒤여야 하므로 같으면 생략한다.
    // 파일에는 초 단위로 적으므로 적힌 값끼리 비교한다.
    ...(endsAt && utc(endsAt) > utc(scheduledAt)
      ? [`DTEND:${utc(endsAt)}`]
      : []),
    `SUMMARY:${escapeText(`[${schedule.companyName}] ${schedule.title}`)}`,
    `DESCRIPTION:${escapeText(schedule.positionTitle)}`,
    ...(locationOrLink ? [`LOCATION:${escapeText(locationOrLink)}`] : []),
    'END:VEVENT',
  ];
}

export function toIcsCalendar(
  schedules: readonly ScheduleWithJob[],
  now = new Date(),
): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Zest//Schedules//KO',
    'CALSCALE:GREGORIAN',
    ...schedules.flatMap((schedule) => toEvent(schedule, now)),
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
