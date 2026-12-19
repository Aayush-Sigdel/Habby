import { z } from 'zod';
import { isDay } from './dates';

const day = z.string().refine(isDay);
// Legacy editors had no length limit. Bound previews at notification time
// and backups at the file boundary, without truncating the stored labels.
const name = z.string().trim().min(1);
const id = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{1,120}$/)
  .refine((value) => !['__proto__', 'constructor', 'prototype'].includes(value));
const minutes = z.number().int().min(1).max(1440);
const time = z.number().int().min(0).max(1439).optional();
export const glyphs = [
  'book',
  'water',
  'leaf',
  'walk',
  'heart',
  'dumbbell',
  'moon',
  'pencil',
  'sun',
  'music',
  'coffee',
  'flower',
  'apple',
  'star',
  'spark',
  'target',
] as const;
export const tones = ['mint', 'blue', 'peach', 'lilac', 'pink', 'gold'] as const;
export const accents = ['Lagoon', 'Iris', 'Berry', 'Ocean'] as const;
const unique = (a: unknown[]) => a.length === new Set(a).size;
const rule = z
  .strictObject({
    from: day,
    target: z.number().int().min(1).max(99999),
    days: z.array(z.number().int().min(0).max(6)).min(1).max(7).refine(unique),
    weekly: z.number().int().min(1).max(7).optional(),
  })
  .refine((r) => !r.weekly || r.days.length === 7);
const habit = z
  .strictObject({
    id,
    title: name,
    kind: z.enum(['check', 'counter', 'timer']),
    icon: z.enum(glyphs),
    tone: z.enum(tones),
    unit: name,
    rules: z
      .array(rule)
      .min(1)
      .refine((rs) => rs.every((r, i) => i === 0 || rs[i - 1].from < r.from)),
    log: z.record(day, z.number().int().nonnegative().max(99999)),
    // Quantities left by Habby's type changes never count as check-ins or minutes.
    legacyCounts: z
      .strictObject({
        unit: name,
        log: z
          .record(day, z.number().int().positive())
          .refine((log) => Object.keys(log).length > 0),
      })
      .optional(),
    reminder: time,
    routineId: id.optional(),
    archived: day.optional(),
    pauses: z
      .array(z.strictObject({ from: day, until: day }).refine((p) => p.from < p.until))
      .refine((ps) => ps.every((p, i) => i === 0 || ps[i - 1].until <= p.from))
      .optional(),
  })
  .refine((h) =>
    h.rules.every((r) =>
      h.kind === 'timer' ? r.target <= 1440 : h.kind === 'check' ? r.target === 1 : true,
    ),
  );
const task = z
  .strictObject({
    id,
    title: name,
    done: z.boolean(),
    date: day.optional(),
    reminder: time,
    remindOn: day.optional(),
    daily: z.boolean().optional(),
  })
  .refine((t) =>
    t.reminder === undefined
      ? !t.remindOn && !t.daily
      : !!(t.date ?? t.remindOn) && (!t.date || !t.remindOn || t.date === t.remindOn),
  );
function uniqueIds(items: { id: string }[]) {
  return unique(items.map((i) => i.id));
}
const list = z
  .strictObject({
    id,
    title: name,
    type: z.enum(['list', 'note']),
    pinned: z.boolean(),
    // Keep original note text intact. The backup boundary enforces the byte limit.
    text: z.string(),
    items: z.array(task),
  })
  .refine((l) => l.type === 'list' || !l.items.length);
// Tasks can move between lists. Older snapshots only required uniqueness
// within each list, which could make a valid move unreadable on restart.
// Zod has already cloned these objects. Keep every original ID we can.
function distinctTaskIds(lists: z.infer<typeof list>[]) {
  const reserved = new Set<string>();
  for (const list of lists) for (const task of list.items) reserved.add(task.id);
  const seen = new Set<string>();
  let serial = 0;
  for (const list of lists) {
    for (const task of list.items) {
      if (seen.has(task.id)) {
        do {
          task.id = 'flow-task-' + ++serial;
        } while (reserved.has(task.id));
      }
      seen.add(task.id);
    }
  }
  return lists;
}
const lists = z.array(list).refine(uniqueIds);
const routine = z.strictObject({
  id,
  name,
  focus: minutes,
  break: z.number().int().min(0).max(1440),
});
const timer = z
  .object({
    id,
    day,
    habitId: id.optional(),
    // A manual correction can happen while a session spans midnight.
    initialMinutes: z.number().int().min(0).max(1440).optional(),
    routine,
    phase: z.enum(['focus', 'break']),
    remainingMs: z.number().int().positive().max(86400000),
    deadline: z.number().int().positive().max(8640000000000000).nullable(),
  })
  .refine((s) => s.remainingMs <= s.routine[s.phase] * 60000);
const prefs = z.strictObject({
  onboarded: z.boolean(),
  sound: z.boolean(),
  vibrate: z.boolean(),
  autoBreak: z.boolean(),
  accent: z.enum(accents),
  compact: z.boolean(),
  rounded: z.boolean(),
  scene: id,
  selectedRoutine: id,
  notifyTimer: z.boolean(),
  motion: z.boolean(),
  keepAwake: z.boolean().default(false),
  legacyPoints: z.number().int().nonnegative(),
});
export const portable = z.object({
  habits: z.array(habit).refine(uniqueIds),
  lists: lists
    .refine((rows) => rows.every((row) => uniqueIds(row.items)))
    .transform(distinctTaskIds),
  routines: z.array(routine).min(1).refine(uniqueIds),
  focus: z.record(day, z.number().int().nonnegative()),
  prefs,
});
// Device-specific paths, active sessions and Play ownership never come from imported files.
export const dataSchema = portable.extend({
  // Recover a move already saved by an older client without accepting ambiguous
  // duplicates within a single list in an untrusted backup.
  lists: lists.transform(distinctTaskIds),
  session: timer.nullable(),
  photos: z.array(z.object({ id, uri: z.string().startsWith('file://') })).refine(uniqueIds),
});
export type Habit = z.infer<typeof habit>;
export type Rule = z.infer<typeof rule>;
export type Task = z.infer<typeof task>;
export type List = z.infer<typeof list>;
export type Routine = z.infer<typeof routine>;
export type Session = z.infer<typeof timer>;
export type Data = z.infer<typeof dataSchema>;
export type Prefs = Data['prefs'];
export type Photo = Data['photos'][number];
export const uid = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
export function initialData(): Data {
  return {
    habits: [],
    lists: [],
    session: null,
    photos: [],
    routines: [
      { id: 'focus-study', name: 'Deep work', focus: 25, break: 5 },
      { id: 'focus-meditation', name: 'Meditate', focus: 10, break: 0 },
      { id: 'focus-read', name: 'Read', focus: 15, break: 5 },
    ],
    focus: {},
    prefs: {
      onboarded: false,
      sound: true,
      vibrate: true,
      autoBreak: false,
      notifyTimer: false,
      motion: true,
      keepAwake: false,
      accent: 'Lagoon',
      compact: false,
      rounded: true,
      scene: 'meadow',
      selectedRoutine: 'focus-study',
      legacyPoints: 0,
    },
  };
}
