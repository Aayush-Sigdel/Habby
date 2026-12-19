import type { Data, Session, Routine } from './model';
import { uid } from './model';
import { dateKey } from './dates';
import { record } from './habits';
export function launch(routine: Routine, now: number, habitId?: string): Session {
  const remainingMs = routine.focus * 60000;
  return {
    id: uid(),
    day: dateKey(new Date(now)),
    routine: { ...routine },
    phase: 'focus',
    habitId,
    remainingMs,
    deadline: now + remainingMs,
  };
}
export function left(s: Session, now: number) {
  return s.deadline === null
    ? s.remainingMs
    : Math.max(0, Math.min(s.remainingMs, s.deadline - now));
}
export function pauseOrResume(data: Data, now: number): Data {
  const s = data.session;
  if (!s) return data;
  const remainingMs = left(s, now);
  if (remainingMs === 0) return reconcile(data, now);
  return {
    ...data,
    session: { ...s, remainingMs, deadline: s.deadline === null ? now + remainingMs : null },
  };
}
// Credit at most one focus interval to the day it started, even if Android killed the process.
export function reconcile(data: Data, now: number): Data {
  const s = data.session;
  if (!s || s.deadline === null || s.deadline > now) return data;
  if (s.phase === 'break') return { ...data, session: null };
  const total = s.routine.focus * 60;
  // Keep even an extreme imported total representable on the next database load.
  const seconds = Math.min(Number.MAX_SAFE_INTEGER, (data.focus[s.day] ?? 0) + total);
  const focus = { ...data.focus, [s.day]: seconds };
  const remainingMs = s.routine.break * 60000;
  const deadline = data.prefs.autoBreak ? s.deadline + remainingMs : null;
  const session: Session | null =
    remainingMs && (deadline === null || deadline > now)
      ? { ...s, phase: 'break', deadline, remainingMs }
      : null;
  const next = { ...data, focus, session };
  if (!s.habitId) return next;
  const h = data.habits.find((item) => item.id === s.habitId);
  if (!h || h.kind !== 'timer') return next;
  // A manual completion made during this session overlaps it. Only add
  // minutes that were present at launch and have not since been removed.
  const previous = h.log[s.day] ?? 0;
  const retained = Math.min(previous, s.initialMinutes ?? previous);
  return record(next, h.id, s.day, Math.max(previous, retained + s.routine.focus), s.day);
}
