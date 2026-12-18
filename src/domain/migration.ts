import { z } from 'zod';
import {
  asDate,
  dateKey,
  everyday,
  isDay,
  monday,
  shift,
  nextReminderDay,
  weekLabels,
} from './dates';
import {
  dataSchema,
  glyphs,
  initialData,
  portable,
  tones,
  type Data,
  type Habit,
  type Task,
} from './model';
import { points } from './habits';
import { scenes } from './catalog';

// The original app wrote separate unversioned JSON values into flow.db's kv table.
type OldRow = Record<string, any>;
function dayOf(value: unknown, fallback: string) {
  if (value == null || value === '') return fallback;
  if (typeof value === 'string' && isDay(value)) return value;
  // Newer legacy entries used Date.toISOString(), while the built-ins used date-only labels.
  if (typeof value === 'string' && (!value.includes('T') || !isDay(value.slice(0, 10))))
    throw new Error('Invalid legacy date');
  if (typeof value !== 'string' && typeof value !== 'number')
    throw new Error('Invalid legacy date');
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) throw new Error('Invalid legacy date');
  return dateKey(d);
}
function oldReminder(r?: OldRow) {
  if (!r?.enabled) return;
  const hour = Number(r.hour ?? 9),
    minute = Number(r.minute ?? 0);
  const ampm = r.ampm?.toUpperCase();
  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    minute < 0 ||
    minute > 59 ||
    (ampm ? !['AM', 'PM'].includes(ampm) || hour < 1 || hour > 12 : hour < 0 || hour > 23)
  )
    throw new Error('Invalid legacy time');
  return (ampm ? (hour % 12) + (ampm === 'PM' ? 12 : 0) : hour) * 60 + minute;
}
// The old UI numbered Monday as zero. Object keys are strings and the old
// notification scheduler also used two-letter labels such as Mo and Su.
function oldIndex(day: unknown) {
  if (typeof day === 'number' && Number.isInteger(day) && day >= 0 && day <= 6) return day;
  if (typeof day === 'string') {
    if (/^[0-6]$/.test(day)) return Number(day);
    const index = weekLabels.findIndex((label) => day === label || day === label.slice(0, 2));
    if (index !== -1) return index;
  }
  throw new Error('Invalid legacy weekday');
}
function oldDays(h: OldRow) {
  const days: unknown[] = h.repeatDays?.length
    ? h.repeatDays
    : h.reminder?.enabled
      ? h.reminder.schedule
      : [];
  if (!days?.length || days.includes('Daily')) return everyday;
  return [...new Set(days.map(oldIndex))].sort();
}
function checkWeek(week: string) {
  if (!isDay(week) || monday(week) !== week) throw new Error('Invalid legacy week');
}
const starterIds = new Set(['h_default_1', 'h_default_2', 'h_default_3']);
const placeholder = '2020-01-01';

function readHabit(h: OldRow, today: string) {
  const checked = new Set<string>();
  const counts: Record<string, number> = {};
  const weeks = Array.isArray(h.checkedDays) ? { [monday(today)]: h.checkedDays } : h.checkedDays;
  if (typeof (weeks ?? {}) !== 'object' || typeof (h.counters ?? {}) !== 'object')
    throw new Error('Invalid legacy history');
  for (const [week, indices] of Object.entries<unknown[]>(weeks ?? {})) {
    checkWeek(week);
    if (!Array.isArray(indices)) throw new Error('Invalid legacy check-ins');
    for (const index of indices) checked.add(shift(week, oldIndex(index)));
  }
  for (const [week, values] of Object.entries<Record<string, number>>(h.counters ?? {})) {
    checkWeek(week);
    if (!values || typeof values !== 'object') throw new Error('Invalid legacy counts');
    for (const [index, n] of Object.entries(values)) {
      const day = shift(week, oldIndex(index));
      if (!Number.isSafeInteger(n) || n < 0) throw new Error('Invalid legacy count');
      if (n > 0) counts[day] = n;
      else if (h.habitType === 'counter') {
        // A zero corrects a counter, never a later check or timer completion.
        delete counts[day];
        checked.delete(day);
      }
    }
  }
  const starter = starterIds.has(h.id) && h.createdAt === placeholder;
  return { h, checked, counts, starter, created: dayOf(h.createdAt, today) };
}

// Habby created all three starters together. Establish their common start
// before restoring any one-day counter goals, even for an untouched sibling.
function starterDate(rows: ReturnType<typeof readHabit>[], legacy: OldRow, today: string) {
  let first = today;
  for (const { h, checked, counts, created } of rows) {
    if (h.createdAt !== placeholder && created < first) first = created;
    for (const day of checked) if (day < first) first = day;
    for (const day of Object.keys(counts)) if (day < first) first = day;
  }
  for (const [day, seconds] of Object.entries<number>(legacy.focusStats ?? {})) {
    if (seconds > 0 && day < first) first = day;
  }
  // New tasks had real creation timestamps. Due dates, the sample tasks'
  // placeholder and automatic launch bonuses aren't evidence of tracking.
  for (const widget of legacy.widgets ?? []) {
    for (const task of widget.items ?? []) {
      if (!task.createdAt || task.createdAt === placeholder) continue;
      try {
        const day = dayOf(task.createdAt, today);
        if (day < first && isDay(day)) first = day;
      } catch {
        // This optional timestamp was never required to migrate a task.
      }
    }
  }
  return first;
}

// Habby's duration controls had no upper bound. The same value could also
// be saved independently on a linked habit, including its checked days.
const maxMinutes = 1440;
function routineMinutes(value: unknown, minimum: number, fallback: number) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(maxMinutes, Math.max(minimum, Math.round(n))) : fallback;
}
function migrateHabit(
  { h, checked, counts, created }: ReturnType<typeof readHabit>,
  i: number,
  today: string,
  routines: Data['routines'],
): Habit {
  const kind = h.habitType ?? 'check';
  const routine =
    kind === 'timer' && h.linkedRoutineId != null
      ? routines.find((r) => r.id === String(h.linkedRoutineId))
      : undefined;
  const target =
    kind === 'timer'
      ? Math.min(
          maxMinutes,
          Number(h.timerHours || 0) * 60 + Number(h.timerMinutes || 0) || routine?.focus || 25,
        )
      : kind === 'counter'
        ? Number(h.counterTarget) || 1
        : 1;
  const log: Record<string, number> = kind === 'counter' ? counts : {};
  for (const day of checked) log[day] ??= target;
  const counterUnit = (typeof h.counterUnit === 'string' && h.counterUnit.trim()) || 'times';
  const oldIcon = h.iconName?.toLowerCase();
  const icon =
    glyphs.find((g) => g === oldIcon) ??
    (oldIcon === 'flower2'
      ? 'flower'
      : oldIcon === 'droplets' || kind === 'counter'
        ? 'water'
        : kind === 'timer'
          ? 'leaf'
          : 'star');
  const from = Object.keys(log).reduce((first, day) => (day < first ? day : first), created);
  const days = oldDays(h);
  const rules = [{ from, days, target }];
  // The old editor could raise a goal without rewriting past checkmarks.
  // Preserve each completed day at its recorded count, then restore the goal.
  for (const day of kind === 'counter' ? [...checked].sort() : []) {
    const count = log[day];
    if (day >= today || !count || count >= target) continue;
    // Replace the initial rule or the preceding day's reset on the same date.
    if (rules[rules.length - 1].from === day) rules.pop();
    rules.push({ from: day, days, target: count }, { from: shift(day, 1), days, target });
  }
  return {
    id: String(h.id ?? 'habit-' + i),
    title: h.title,
    icon,
    tone: tones[i % tones.length],
    kind,
    rules,
    unit: kind === 'timer' ? 'min' : counterUnit,
    log,
    ...(kind !== 'counter' && Object.keys(counts).length
      ? { legacyCounts: { unit: counterUnit, log: counts } }
      : {}),
    reminder: oldReminder(h.reminder),
    routineId: routine?.id,
  };
}
function migrateTask(t: OldRow, i: number, now: number): Task {
  const reminder = oldReminder(t.reminder);
  // The original task editor stored an explicit Daily schedule for repeating alerts.
  const daily =
    reminder !== undefined &&
    Array.isArray(t.reminder.schedule) &&
    t.reminder.schedule.includes('Daily');
  const date = t.date != null && t.date !== '' ? dayOf(t.date, dateKey(new Date(now))) : undefined;
  return {
    id: String(t.id ?? 'task-' + i),
    title: t.title,
    done: t.completed ?? false,
    date,
    reminder,
    remindOn: reminder === undefined ? undefined : (date ?? nextReminderDay(reminder, now)),
    ...(daily ? { daily: true } : {}),
  };
}
export function migrate(legacy: OldRow, today = dateKey()): Data {
  // A missing SQLite version marker must not turn a current snapshot into empty legacy rows.
  const currentKeys = ['lists', 'routines', 'prefs', 'session', 'photos', 'focus'];
  if (
    Object.keys(legacy).some(
      (key) => currentKeys.includes(key) || key.startsWith('habits/') || key.startsWith('lists/'),
    ) ||
    legacy.habits?.some((h: OldRow) => 'rules' in h || 'log' in h || 'legacyCounts' in h)
  )
    return dataSchema.strict().parse(legacy);
  const data = initialData();
  if (legacy.focusTasks?.length) {
    data.routines = legacy.focusTasks.map((r: OldRow, i: number) => ({
      id: String(r.id ?? 'focus-task-' + i),
      name: r.name?.trim() || 'Routine',
      focus: routineMinutes(r.focus, 1, 25),
      break: routineMinutes(r.break, 0, 5),
    }));
  } else {
    // AppContext persisted focusTasks only after a change. Until then the
    // original built-ins supplied the links, including a five-minute break.
    const oldDefaults = [
      { id: 'focus-meditation', name: 'Meditation', focus: 10, break: 5 },
      { id: 'focus-study', name: 'Study', focus: 25, break: 5 },
      { id: 'focus-custom', name: 'Custom', focus: 25, break: 5 },
    ];
    if (
      legacy.habits?.some(
        (h: OldRow) =>
          h.habitType === 'timer' && oldDefaults.some((r) => r.id === h.linkedRoutineId),
      )
    )
      data.routines = oldDefaults;
  }
  const habits: OldRow[] = legacy.habits ?? [];
  const rows = habits.map((h) => readHabit(h, today));
  if (rows.some((row) => row.starter)) {
    const first = starterDate(rows, legacy, today);
    for (const row of rows) if (row.starter) row.created = first;
  }
  data.habits = rows.map((row, i) => migrateHabit(row, i, today, data.routines));
  const clock = new Date(Date.now());
  const now =
    dateKey(clock) === today
      ? clock.getTime()
      : asDate(today).setHours(
          clock.getHours(),
          clock.getMinutes(),
          clock.getSeconds(),
          clock.getMilliseconds(),
        );
  const pinned = new Set((legacy.homePreferences?.pinnedWidgetIds ?? []).map(String));
  data.lists = (legacy.widgets ?? []).map((w: OldRow, i: number) => ({
    id: String(w.id ?? 'widget-' + i),
    title: w.title,
    type: w.type,
    pinned: pinned.has(String(w.id)),
    text: w.content ?? '',
    items: (w.items ?? []).map((t: OldRow, index: number) => migrateTask(t, index, now)),
  }));
  data.focus = legacy.focusStats ?? {};
  data.photos = (legacy.customBackgrounds ?? [])
    .filter((p: OldRow) => p.source?.uri?.startsWith('file://'))
    .map((p: OldRow) => ({ id: String(p.id), uri: p.source.uri }));
  const oldScene = legacy.selectedBackground?.id;
  const active = data.photos.find((p) => p.id === String(oldScene));
  data.prefs = {
    ...data.prefs,
    selectedRoutine: data.routines[0].id,
    scene: active?.id ?? data.prefs.scene,
    legacyPoints: Math.max(0, (legacy.points ?? 0) - points(data)),
    sound: legacy.focusPreferences?.soundEnabled ?? true,
    autoBreak: legacy.focusPreferences?.autoStartBreaks ?? false,
    vibrate: legacy.focusPreferences?.vibrationEnabled ?? true,
    onboarded: !!(
      legacy.homePreferences?.onboardingCompleted ||
      data.habits.length ||
      data.lists.length ||
      Object.keys(data.focus).length
    ),
  };
  return dataSchema.parse(data);
}
const backup = z.strictObject({
  format: z.literal('flow-data'),
  version: z.literal(2),
  data: portable.strict(),
});
export const sizeLimit = 10 * 1024 * 1024;
// The document picker reports bytes. Count UTF-8 bytes when the UTF-16
// length alone cannot guarantee the export will fit on restore.
export function tooLarge(raw: string) {
  if (raw.length > sizeLimit) return true;
  if (raw.length * 3 <= sizeLimit) return false;
  let bytes = 0;
  for (const ch of raw) {
    const n = ch.codePointAt(0)!;
    bytes += n < 128 ? 1 : n < 2048 ? 2 : n < 65536 ? 3 : 4;
    if (bytes > sizeLimit) return true;
  }
  return false;
}
function preparePortable(data: z.infer<typeof portable>, source: 'device' | 'file') {
  // A backup may select a catalog scene. Never let a file select a private photo on the receiving phone.
  if (!scenes.some((scene) => scene.id === data.prefs.scene)) data.prefs.scene = 'meadow';
  const routines = new Set(data.routines.map((r) => r.id));
  // Older local data could retain deleted routines. The duration lives in
  // the rule itself, so we can export it without a dangling link.
  if (!routines.has(data.prefs.selectedRoutine)) {
    if (source === 'file') throw new Error('Missing selected routine');
    data.prefs.selectedRoutine = data.routines[0].id;
  }
  for (const h of data.habits) {
    if (h.routineId && (h.kind !== 'timer' || !routines.has(h.routineId))) {
      if (source === 'file') throw new Error('Invalid habit routine');
      delete h.routineId;
    }
    // Values may be above a reduced target, but never above the limit for this kind.
    const max = h.kind === 'check' ? 1 : h.kind === 'timer' ? 1440 : 99999;
    if (Object.keys(h.log).some((day) => day < h.rules[0].from || h.log[day] > max))
      throw new Error('Invalid history');
  }
}
export function exportData(data: Data) {
  const contents = portable.parse(data);
  preparePortable(contents, 'device');
  if (data.photos.some((p) => p.id === contents.prefs.scene)) contents.prefs.scene = 'meadow';
  const raw = JSON.stringify({ format: 'flow-data', version: 2, data: contents });
  if (tooLarge(raw)) throw new Error('Backup too large');
  return raw;
}
export function importData(raw: string): Data {
  if (tooLarge(raw)) throw new Error('Backup too large');
  let fields = 0;
  const parsed = JSON.parse(raw, (key, value) => {
    // Zod omits this key from records instead of reporting an invalid calendar key.
    if (key === '__proto__') throw new Error('Invalid backup key');
    if (value && typeof value === 'object' && !Array.isArray(value))
      fields += Object.keys(value).length;
    return value;
  });
  // JSON.parse keeps only the last occurrence of a duplicate field, even
  // for escaped spellings of the same date. Each colon outside a string in
  // valid JSON must correspond to one surviving field.
  let quoted = false;
  for (let i = 0; i < raw.length; i++) {
    if (quoted && raw[i] === '\\') i++;
    else if (raw[i] === '"') quoted = !quoted;
    else if (!quoted && raw[i] === ':') fields--;
  }
  if (fields !== 0) throw new Error('Duplicate backup field');
  const { data } = backup.parse(parsed);
  preparePortable(data, 'file');
  return { ...data, session: null, photos: [] };
}
