import { uid, type Data, type Habit, type Task } from './model';
import { reconcile } from './timer';
import { scheduled } from './habits';

// Permission prompts and Android confirmation dialogs can outlive the state
// the editor was opened with. Always apply drafts to the latest snapshot.
export function saveHabit(data: Data, draft: Habit, editing: boolean): Data {
  const source = data.habits.find((h) => h.id === draft.id);
  if (editing !== !!source || data.session?.habitId === draft.id) return data;
  // A unit is shared by all dates. Never relabel a count that arrived
  // while a form was open, even if the editor initially allowed a new unit.
  if (
    source &&
    (source.kind !== draft.kind || (source.kind === 'counter' && source.unit !== draft.unit)) &&
    Object.keys(source.log).length
  )
    return data;
  return {
    ...data,
    habits: source
      ? data.habits.map((h) =>
          h === source
            ? {
                ...draft,
                log: h.log,
                legacyCounts: h.legacyCounts,
                archived: h.archived,
                pauses: h.pauses,
              }
            : h,
        )
      : [...data.habits, draft],
    prefs: { ...data.prefs, onboarded: true },
  };
}

export function archiveHabit(data: Data, id: string, day: string): Data {
  const habit = data.habits.find((h) => h.id === id);
  if (!habit || habit.archived || data.session?.habitId === id) return data;
  return { ...data, habits: data.habits.map((h) => (h === habit ? { ...h, archived: day } : h)) };
}

// A day removed from the schedule can still have an entry. It stays visible
// in history without inflating the number of tasks due on that day.
export function offScheduleEntries(habits: Habit[], day: string) {
  return habits.filter((h) => !!h.log[day] && !scheduled(h, day));
}

export function saveTask(data: Data, draft: Task, targetId?: string, sourceId?: string): Data {
  const source = sourceId ? data.lists.find((l) => l.id === sourceId) : undefined;
  const old = source?.items.find((t) => t.id === draft.id);
  if (sourceId && !old) return data;
  const task = old ? { ...draft, done: old.done } : draft;
  if (!targetId && !sourceId)
    return {
      ...data,
      lists: [
        ...data.lists,
        { id: uid(), title: 'Inbox', type: 'list', pinned: false, text: '', items: [task] },
      ],
    };
  const target = data.lists.find((l) => l.id === targetId && l.type === 'list');
  if (!target) return data;
  const lists = data.lists.map((list) => {
    if (list === target) {
      const items =
        list === source
          ? list.items.map((t) => (t.id === task.id ? task : t))
          : [...list.items, task];
      return { ...list, items };
    }
    if (list === source) return { ...list, items: list.items.filter((t) => t.id !== task.id) };
    return list;
  });
  return { ...data, lists };
}

export function endSession(data: Data, expected: Data['session'], now: number) {
  if (!expected || data.session?.id !== expected.id || data.session.phase !== expected.phase)
    return data;
  if (data.session.deadline !== null && data.session.deadline <= now) return reconcile(data, now);
  return { ...data, session: null };
}
