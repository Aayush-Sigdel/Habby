import { atTime, dateKey, isDay, shift } from './dates';
import { done, ruleOn, scheduled, weekCount, record } from './habits';
import type { Data, Habit } from './model';

export type Reminder = {
  kind: 'habit' | 'task' | 'timer';
  // Opaque alarm identity. stillDue and fromAction resolve the stored item.
  id: string;
  list?: string;
  day: string;
  title: string;
  time: number;
  checkable: boolean;
  // Snooze changes the delivery timestamp. Keep the original setting for stale-action checks.
  minutes?: number;
};
const alarmLimit = 360;
const titleLimit = 150;
let graphemes: Intl.Segmenter | undefined;

// Some native runtimes lack Intl.Segmenter. Keep surrogate pairs, common
// accents, emoji modifiers, joined emoji and paired flag letters together.
function fallbackCut(text: string, end: number) {
  let start = 0,
    offset = 0,
    joined = false,
    firstFlag = false;
  for (const symbol of text) {
    const code = symbol.codePointAt(0)!;
    const flag = code >= 0x1f1e6 && code <= 0x1f1ff;
    const modifier = code >= 0x1f3fb && code <= 0x1f3ff;
    const mark =
      /[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u200d\u20d0-\u20ff\ufe00-\ufe0f\ufe20-\ufe2f]/.test(
        symbol,
      );
    if (!joined && !mark && !modifier && !(flag && firstFlag)) start = offset;
    offset += symbol.length;
    if (offset > end) return start;
    joined = code === 0x200d;
    firstFlag = flag && !firstFlag;
  }
  return offset;
}

function preview(title: string) {
  if (title.length <= titleLimit) return title;
  // Segment only a short prefix, including the first excluded code point.
  const end = titleLimit - 1;
  const prefix = title.slice(0, end + 2);
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function')
    graphemes ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  const cut = graphemes?.segment(prefix).containing?.(end)?.index ?? fallbackCut(prefix, end);
  return prefix.slice(0, cut) + '…';
}

// A compact change detector for text beyond the preview. Two independent
// 32-bit accumulators avoid storing another unbounded string in the alarm.
function titleKey(title: string) {
  let a = 2166136261,
    b = 5381;
  for (let i = 0; i < title.length; i++) {
    const code = title.charCodeAt(i);
    a = Math.imul(a ^ code, 16777619);
    b = Math.imul(b, 33) ^ code;
  }
  return (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36);
}

// Native scheduling and snooze round-trip the same ID and visible title.
// A stored ID never contains a dot. Bind the alarm to the full label and
// daily start, keeping existing short, one-off alarm IDs unchanged.
function identity(item: { id: string; title: string }, dailyStart?: string) {
  let id = item.id;
  if (dailyStart) id += '.d' + dailyStart;
  if (item.title.length > titleLimit) id += '.t' + titleKey(item.title);
  return { id, title: preview(item.title) };
}
function sourceId(r: Reminder) {
  return r.id.split('.', 1)[0];
}
function habitDue(h: Habit, day: string) {
  if (h.archived || h.reminder === undefined || !scheduled(h, day) || done(h, day)) return false;
  const weekly = ruleOn(h, day).weekly;
  return !weekly || weekCount(h, day) < weekly;
}
// Short rolling window allows canceling reminders after an early check-in and avoids
// indefinite nags on abandoned installs. Keep below Android's per-app alarm budget.
export function reminders(d: Data, now: number): Reminder[] {
  const today = dateKey(new Date(now));
  const events: Reminder[] = [];
  const rollingDays = Array.from({ length: 30 }, (_, i) => shift(today, i));
  // Only retain the earliest alarms. Insert after ties so tasks in list
  // order still precede habits at the same time, including at the cutoff.
  function insert(r: Reminder) {
    if (events.length === alarmLimit && r.time >= events[alarmLimit - 1].time) return false;
    let lo = 0,
      hi = events.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (events[mid].time <= r.time) lo = mid + 1;
      else hi = mid;
    }
    if (events.length === alarmLimit) events.pop();
    events.splice(lo, 0, r);
    return true;
  }
  for (const list of d.lists)
    for (const task of list.items) {
      if (task.done || task.reminder === undefined) continue;
      const start = task.date ?? task.remindOn;
      if (!start || (task.daily && start > rollingDays[rollingDays.length - 1])) continue;
      const label = identity(task, task.daily ? start : undefined);
      // One-offs keep their exact date even beyond the rolling window.
      for (const day of task.daily ? rollingDays : [start]) {
        if (day < start) continue;
        const alarm = atTime(day, task.reminder);
        if (alarm.getTime() <= now || (task.daily && dateKey(alarm) !== day)) continue;
        if (
          !insert({
            kind: 'task',
            ...label,
            list: list.id,
            day,
            time: alarm.getTime(),
            minutes: task.reminder,
            checkable: true,
          })
        )
          break;
      }
    }
  for (const h of d.habits) {
    if (h.archived || h.reminder === undefined) continue;
    const label = identity(h);
    for (const day of rollingDays) {
      if (!habitDue(h, day)) continue;
      const alarm = atTime(day, h.reminder);
      // Avoid scheduling twice on the next local day after a date-line change.
      if (alarm.getTime() <= now || dateKey(alarm) !== day) continue;
      if (
        !insert({
          kind: 'habit',
          ...label,
          day,
          time: alarm.getTime(),
          minutes: h.reminder,
          checkable: h.kind === 'check',
        })
      )
        break;
    }
  }
  const timers: Reminder[] = [];
  const s = d.session;
  if (s?.deadline && s.deadline > now && d.prefs.notifyTimer) {
    timers.push({
      kind: 'timer',
      day: s.day,
      id: s.id,
      title: s.phase === 'focus' ? 'Focus complete' : 'Break complete',
      time: s.deadline,
      checkable: false,
    });
    if (s.phase === 'focus' && d.prefs.autoBreak && s.routine.break) {
      timers.push({
        kind: 'timer',
        day: s.day,
        id: s.id,
        title: 'Break complete',
        time: s.deadline + s.routine.break * 60000,
        checkable: false,
      });
    }
  }
  const planned = events.slice(0, alarmLimit - timers.length);
  return [...timers, ...planned];
}
export function stillDue(data: Data, r: Reminder) {
  if (!r || !isDay(r.day) || typeof r.id !== 'string') return false;
  const id = sourceId(r);
  // Only older untagged alerts could predate the original wall-time field.
  if (r.id !== id && r.minutes === undefined) return false;
  if (r.kind === 'task') {
    const t = data.lists.find((l) => l.id === r.list)?.items.find((t) => t.id === id);
    const start = t?.date ?? t?.remindOn;
    if (!t || !start || !r.checkable || t.done || t.reminder === undefined) return false;
    if (t.daily ? r.day < start : r.day !== start) return false;
    const label = identity(t, t.daily ? start : undefined);
    return (
      label.id === r.id &&
      label.title === r.title &&
      (r.minutes === undefined || r.minutes === t.reminder)
    );
  }
  if (r.kind !== 'habit') return false;
  const h = data.habits.find((h) => h.id === id);
  if (!h) return false;
  const label = identity(h);
  return (
    label.id === r.id &&
    label.title === r.title &&
    r.checkable === (h.kind === 'check') &&
    (r.minutes === undefined || r.minutes === h.reminder) &&
    habitDue(h, r.day)
  );
}
export function fromAction(data: Data, r: Reminder, today = dateKey()): Data {
  if (r?.checkable !== true || r.day > today || !stillDue(data, r)) return data;
  const id = sourceId(r);
  if (r.kind === 'habit') return record(data, id, r.day, 1, today);
  if (r.kind === 'task')
    return {
      ...data,
      lists: data.lists.map((l) =>
        l.id === r.list
          ? { ...l, items: l.items.map((t) => (t.id === id ? { ...t, done: true } : t)) }
          : l,
      ),
    };
  return data;
}
