import { isDay, shift } from './dates';
import { progress } from './habits';
import type { Data } from './model';

// Only anonymous aggregates cross the bridge. An absent snapshot means erase.
export function widgetSnapshot(data: Data, today: string) {
  if (!data.prefs.onboarded) return null;
  if (!isDay(today)) throw new Error('Invalid widget date');
  const { habits, session } = data;
  const days = [today, shift(today, 1)].map((day) => {
    const { complete, total, flexible } = progress(habits, day);
    return { day, complete, total, weekly: flexible.length };
  });
  return {
    version: 1,
    active: habits.some((habit) => !habit.archived),
    days,
    timer: session
      ? {
          phase: session.phase,
          deadline: session.deadline,
          remainingMs: session.deadline === null ? session.remainingMs : null,
        }
      : null,
  };
}

export interface WidgetBridge {
  publish(json: string): Promise<void>;
  clear(): Promise<void>;
}

// A new snapshot can replace a queued edit, but must never skip an erase.
// Callers sharing a batch see its result, including a native rejection.
export function createWidgetWriter(bridge: WidgetBridge) {
  let tail = Promise.resolve();
  let queued: { json: string | null; result: Promise<void> } | undefined;

  return (snapshot: ReturnType<typeof widgetSnapshot>): Promise<void> => {
    const json = snapshot === null ? null : JSON.stringify(snapshot);
    if (queued && (queued.json !== null || json === null)) {
      queued.json = json;
      return queued.result;
    }
    const result: Promise<void> = tail.then((): Promise<void> => {
      if (queued === batch) queued = undefined;
      return batch.json === null ? bridge.clear() : bridge.publish(batch.json);
    });
    const batch = { json, result };
    queued = batch;
    // Recover the chain, while returning the original promise to the caller.
    tail = result.catch(() => {});
    return result;
  };
}
