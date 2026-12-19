import { week } from './dates';
import type { Data, Session } from './model';

// A timer only earns its final ray once the focus seconds are saved.
// Re-derive the seven suns from the existing, local daily totals.
export function sunStage(session: Session | null, progress: number, justSaved: boolean) {
  if (!session || session.phase === 'break') return justSaved || session?.phase === 'break' ? 4 : 0;
  return Math.min(3, Math.floor(Math.max(0, progress) * 4));
}
export function sunWeek(focus: Data['focus'], day: string, until = day) {
  const days = week(day).map((date) => ({ date, seconds: date <= until ? (focus[date] ?? 0) : 0 }));
  return {
    days,
    count: days.filter((d) => d.seconds > 0).length,
    seconds: days.reduce((total, d) => total + d.seconds, 0),
  };
}
