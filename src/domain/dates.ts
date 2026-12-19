// A Day is a local calendar label. Only convert it to an instant for a picker or an alarm.
export type Day = string;
export const weekLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const everyday = [0, 1, 2, 3, 4, 5, 6];
export const pad = (n: number) => String(n).padStart(2, '0');
function key(year: number, month: number, day: number): Day {
  return [String(year).padStart(4, '0'), pad(month), pad(day)].join('-');
}
export function dateKey(date = new Date()): Day {
  return key(date.getFullYear(), date.getMonth() + 1, date.getDate());
}
export function asDate(day: Day) {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(0);
  date.setHours(12, 0, 0, 0);
  date.setFullYear(y, m - 1, d);
  return date;
}
// Do calendar arithmetic without a zone offset. Even a skipped local day
// (e.g. 2011-12-30 in Samoa) must remain addressable in a transferred log.
function calendar(day: Day) {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(0);
  date.setUTCFullYear(y, m - 1, d);
  return date;
}
function calendarKey(d: Date) {
  return key(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}
export function isDay(day: string) {
  return (
    typeof day === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    day >= '0001-01-01' &&
    calendarKey(calendar(day)) === day
  );
}
export function shift(day: Day, amount: number) {
  const d = calendar(day);
  d.setUTCDate(d.getUTCDate() + amount);
  return calendarKey(d);
}
export function weekIndex(day: Day) {
  return (calendar(day).getUTCDay() + 6) % 7;
}
export const monday = (day: Day) => shift(day, -weekIndex(day));
export function week(day: Day) {
  const first = monday(day);
  return everyday.map((delta) => shift(first, delta));
}
export function monthGrid(day: Day) {
  const first = day.slice(0, 7) + '-01';
  const end = calendar(first);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  const lead = weekIndex(first);
  const length = Math.ceil((lead + end.getUTCDate()) / 7) * 7;
  return Array.from({ length }, (_, i) => shift(first, i - lead));
}
export function formatDay(
  day: Day,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' },
) {
  return calendar(day).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' });
}
export function atTime(day: Day, minutes: number) {
  const d = asDate(day);
  d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return d;
}
export function nextReminderDay(minutes: number, now: number) {
  const day = dateKey(new Date(now));
  const next = atTime(day, minutes).getTime() > now ? day : shift(day, 1);
  return dateKey(atTime(next, minutes));
}
// Keep the configured wall time visible even during a daylight-saving gap.
export const fmtTime = (minutes: number) =>
  new Date(minutes * 60000).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  });
export function duration(seconds: number) {
  const mins = Math.floor(seconds / 60);
  return mins < 60
    ? mins + ' min'
    : Math.floor(mins / 60) + 'h' + (mins % 60 ? ' ' + (mins % 60) + 'm' : '');
}
