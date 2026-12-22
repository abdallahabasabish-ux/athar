const MS_DAY = 86_400_000;

export function dayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  const d = `${date.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function addDays(key: string, amount: number): string {
  const date = parseDayKey(key);
  date.setDate(date.getDate() + amount);
  return dayKey(date);
}

/** Monday-first week start. */
export function weekStartKey(key: string): string {
  const date = parseDayKey(key);
  const day = date.getDay(); // 0 = Sunday
  const diff = day === 0 ? -6 : 1 - day;
  return addDays(key, diff);
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseDayKey(a).getTime() - parseDayKey(b).getTime()) / MS_DAY);
}

const dateFmt = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' });
const dateYearFmt = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const weekdayFmt = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long' });
const shortFmt = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'short' });

export function formatDay(key: string, withYear = false): string {
  return (withYear ? dateYearFmt : dateFmt).format(parseDayKey(key));
}

export function weekdayName(key: string): string {
  return weekdayFmt.format(parseDayKey(key));
}

export function weekdayShort(key: string): string {
  return shortFmt.format(parseDayKey(key));
}

export function isToday(key: string): boolean {
  return key === dayKey();
}
