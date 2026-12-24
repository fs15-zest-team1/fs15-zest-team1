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

/** KST 기준 MM.DD. */
export function formatKstMonthDay(value: string | Date): string {
  return toKstDateKey(value).slice(5).replace('-', '.');
}
