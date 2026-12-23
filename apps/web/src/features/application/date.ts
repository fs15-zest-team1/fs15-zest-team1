const kstDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** KST 기준 YYYY-MM-DD. */
export function toKstDateKey(value: string | Date): string {
  return kstDate.format(new Date(value));
}

/** 두 날짜 키(YYYY-MM-DD)의 일수 차이. */
export function daysBetween(fromKey: string, toKey: string): number {
  return (Date.parse(toKey) - Date.parse(fromKey)) / 86_400_000;
}

/** KST 기준 MM.DD. */
export function formatKstMonthDay(value: string | Date): string {
  return toKstDateKey(value).slice(5).replace('-', '.');
}

const kstTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Seoul',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;

/** KST 기준 HH:mm. */
export function formatKstTime(value: string | Date): string {
  return kstTime.format(new Date(value));
}

/** YYYY-MM-DD 키의 요일. */
export function weekdayOf(dateKey: string): string {
  return WEEKDAYS[new Date(`${dateKey}T00:00:00Z`).getUTCDay()]!;
}

/** 'YYYY-MM'에서 offset개월 이동한 'YYYY-MM'. */
export function shiftMonth(monthKey: string, offset: number): string {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(Date.UTC(year!, month! - 1 + offset, 1))
    .toISOString()
    .slice(0, 7);
}

/** 일요일부터 시작하는 주 단위 날짜 키. 앞뒤 달의 날짜로 주를 채운다. */
export function buildMonthWeeks(monthKey: string): string[][] {
  const [year, month] = monthKey.split('-').map(Number);
  const first = new Date(Date.UTC(year!, month! - 1, 1));
  const lead = first.getUTCDay();
  const days = new Date(Date.UTC(year!, month!, 0)).getUTCDate();

  return Array.from({ length: Math.ceil((lead + days) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, day) =>
      new Date(Date.UTC(year!, month! - 1, 1 - lead + week * 7 + day))
        .toISOString()
        .slice(0, 10),
    ),
  );
}

/** KST 기준 YYYY.MM.DD. */
export function formatKstDate(value: string | Date): string {
  return toKstDateKey(value).replaceAll('-', '.');
}

/** 입력한 KST 날짜·시간을 API로 보낼 ISO 8601 문자열로 만든다. */
export function fromKstInput(dateKey: string, time: string): string {
  return new Date(`${dateKey}T${time}:00+09:00`).toISOString();
}
