import { asDate, atTime, dateKey, shift, weekIndex } from './dates';

export type EventPlan = {
  date?: string;
  days?: number[];
  minutes?: number;
  duration?: number;
};

// The calendar app owns the event. Flow suggests a single time, never writes
// to a calendar directly and does not request read or write permissions.
export function draftTimes(plan: EventPlan, now = new Date()) {
  const today = dateKey(now);
  if (!plan.date && !plan.days && plan.minutes === undefined) return {};
  if (plan.date && plan.minutes === undefined) {
    // Android calendar all-day extras use UTC midnight, independent of local offset.
    const d = asDate(plan.date);
    const startDate = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    return { allDay: true, startDate, endDate: new Date(startDate.getTime() + 86400000) };
  }
  const when = plan.minutes ?? 9 * 60;
  let date = plan.date ?? today;
  if (!plan.date) {
    if (atTime(today, when) <= now) date = shift(today, 1);
    if (plan.days?.length) {
      for (let i = 0; i < 7 && !plan.days.includes(weekIndex(date)); i++) date = shift(date, 1);
    }
  }
  const startDate = atTime(date, when);
  const endDate = new Date(startDate.getTime() + (plan.duration ?? 15) * 60000);
  return { startDate, endDate, allDay: false };
}
