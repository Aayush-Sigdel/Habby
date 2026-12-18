import type { Data, List } from './model';

// Capture the immutable task records counted by the dialog. A notification
// can finish another task, and a restored backup can reuse the same IDs.
export function clearCompleted(confirmed: List) {
  const completed = new Set(confirmed.items.filter((task) => task.done));
  return (data: Data): Data => {
    const list = data.lists.find((item) => item.id === confirmed.id);
    if (!list) return data;
    const items = list.items.filter((task) => !task.done || !completed.has(task));
    if (items.length === list.items.length) return data;
    return {
      ...data,
      lists: data.lists.map((item) => (item === list ? { ...list, items } : item)),
    };
  };
}
