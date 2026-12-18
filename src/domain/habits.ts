import { dateKey, isDay, monday, shift, weekIndex, weekLabels, type Day } from './dates';
import type { Habit, Rule, Data } from './model';
// Rules and archive spans are ordered by the first day they apply.
function latest<T extends { from: Day }>(items: T[], day: Day): T | undefined {
  let lo = -1,
    hi = items.length;
  while (lo + 1 < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (items[mid].from <= day) lo = mid;
    else hi = mid;
  }
  return items[lo];
}
export function ruleOn(h: Habit, day: Day): Rule {
  return latest(h.rules, day) ?? h.rules[0];
}
export const done = (h: Habit, day: Day) => (h.log[day] ?? 0) >= ruleOn(h, day).target;
function pausedOn(h: Habit, day: Day) {
  const pause = h.pauses && latest(h.pauses, day);
  return pause && day < pause.until ? pause : undefined;
}
function matches(h: Habit, day: Day, weekday: number, rule: Rule) {
  return (
    day >= h.rules[0].from &&
    (!h.archived || h.archived > day) &&
    !pausedOn(h, day) &&
    rule.days.includes(weekday)
  );
}
export function scheduled(h: Habit, day: Day) {
  return isDay(day) && matches(h, day, weekIndex(day), ruleOn(h, day));
}
export function restoreHabit(h: Habit, today: Day): Habit {
  if (!h.archived || !isDay(today)) return h;
  const restored = { ...h, archived: undefined };
  if (h.archived >= today) return restored;
  // Restoring and re-archiving on the same day leaves one continuous pause.
  const archived = h.archived;
  const before = (h.pauses ?? []).filter((p) => p.until < archived);
  const after = (h.pauses ?? []).filter((p) => p.from > today);
  const first = h.pauses?.[before.length];
  const from = first && first.from < archived ? first.from : archived;
  return { ...restored, pauses: [...before, { from, until: today }, ...after] };
}
export function weekCount(h: Habit, day: Day) {
  const first = monday(day);
  const weekly = !!ruleOn(h, day).weekly;
  let n = 0;
  for (let i = 0; i < 7; i++) {
    const d = shift(first, i);
    // A fixed check-in already counted in its daily total. It cannot also
    // satisfy a weekly goal introduced later in the week, or vice versa.
    if (h.log[d] && !!ruleOn(h, d).weekly === weekly && scheduled(h, d) && done(h, d)) n++;
  }
  return n;
}
// Flexible weekly goals stay out of the daily denominator, including on rest days.
export function progress(habits: Habit[], day: Day) {
  const fixed: Habit[] = [],
    flexible: Habit[] = [];
  let complete = 0;
  // Parse the grid cell's calendar date once regardless of habit count.
  const weekday = isDay(day) ? weekIndex(day) : -1;
  for (const h of habits) {
    const rule = ruleOn(h, day);
    if (!matches(h, day, weekday, rule)) continue;
    if (rule.weekly) flexible.push(h);
    else {
      fixed.push(h);
      if ((h.log[day] ?? 0) >= rule.target) complete++;
    }
  }
  return { fixed, flexible, complete, total: fixed.length };
}
export function scheduleLabel(r: Rule) {
  if (r.weekly) return r.weekly + '× a week';
  if (r.days.length === 7) return 'Every day';
  if (r.days.join() === '0,1,2,3,4') return 'Weekdays';
  if (r.days.join() === '5,6') return 'Weekends';
  return r.days.map((i) => weekLabels[i]).join(', ');
}
// An unfinished current period can still be completed. Only a missed past period breaks a streak.
export function streak(h: Habit, today: Day) {
  if (!isDay(today)) return 0;
  const weekly = !!ruleOn(h, today).weekly;
  let n = 0,
    d = today;
  while (d >= h.rules[0].from) {
    const rule = ruleOn(h, d);
    if (!!rule.weekly !== weekly) break;
    const first = rule.weekly ? monday(d) : d;
    // Jump over long absences. Old saves may contain adjacent archive spans.
    let active = d;
    while (active >= first) {
      const absentSince =
        h.archived && active >= h.archived ? h.archived : pausedOn(h, active)?.from;
      if (!absentSince) break;
      active = shift(absentSince, -1);
    }
    if (active < first) {
      d = active;
      continue;
    }
    if (rule.weekly) {
      if (weekCount(h, d) >= rule.weekly) n++;
      else if (d !== today) break;
    } else if (scheduled(h, d)) {
      if (done(h, d)) n++;
      else if (d !== today) break;
    }
    d = shift(first, -1);
  }
  return n;
}
export function changeRule(h: Habit, next: Rule) {
  const prev = ruleOn(h, next.from);
  if (
    prev.target === next.target &&
    prev.weekly === next.weekly &&
    prev.days.join() === next.days.join()
  )
    return h.rules;
  // A clock or zone change can put an existing edit ahead of today's date.
  return [
    ...h.rules.filter((r) => r.from < next.from),
    next,
    ...h.rules.filter((r) => r.from > next.from),
  ];
}
export function record(
  data: Data,
  id: string,
  day: Day,
  value: number | ((previous: number) => number),
  today = dateKey(),
): Data {
  const h = data.habits.find((item) => item.id === id);
  if (!h || day > today || !scheduled(h, day)) return data;
  const previous = h.log[day] ?? 0;
  if (typeof value === 'function') value = value(previous);
  if (!Number.isFinite(value)) return data;
  // A timer may have run longer than a goal lowered during the session.
  // Undo must also be able to put back the full duration of a removed log.
  const ceiling = h.kind === 'timer' ? 1440 : Math.max(previous, ruleOn(h, day).target);
  const n = Math.max(0, Math.min(Math.floor(value), ceiling));
  if (n === previous) return data;
  const log = { ...h.log };
  if (n) log[day] = n;
  else delete log[day];
  const active = data.session;
  // Only capture the starting balance when the first manual edit races a
  // linked session. Reconciliation has already cleared or advanced the phase.
  const session =
    active?.phase === 'focus' &&
    active.habitId === id &&
    active.day === day &&
    active.initialMinutes === undefined &&
    h.kind === 'timer'
      ? { ...active, initialMinutes: previous }
      : active;
  return {
    ...data,
    session,
    habits: data.habits.map((item) => (item.id === id ? { ...item, log } : item)),
  };
}
export function points(data: Data) {
  // Derived from distinct entries, so toggling or double-tapping cannot farm rewards.
  return (
    data.prefs.legacyPoints +
    data.habits.reduce((p, h) => p + 10 * Object.keys(h.log).filter((d) => done(h, d)).length, 0)
  );
}
