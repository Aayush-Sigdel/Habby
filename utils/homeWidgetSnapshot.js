import { getItem, setItem } from "./database";

export const HOME_WIDGET_SNAPSHOT_KEY = "homeWidgetSnapshot";

const toDateOnly = (date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

const dayIndex = (date) => {
  const day = date.getDay();
  return day === 0 ? 6 : day - 1;
};

const weekKey = (date) => {
  const d = toDateOnly(date);
  const diff = dayIndex(d);
  d.setDate(d.getDate() - diff);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
};

const isHabitCompletedOnDate = (habit, date) => {
  const wk = weekKey(date);
  const idx = dayIndex(date);
  return !!habit?.checkedDays?.[wk]?.includes(idx);
};

const habitCurrentStreak = (habit) => {
  if (!habit?.checkedDays) return 0;

  let streak = 0;
  let cursor = toDateOnly(new Date());

  while (isHabitCompletedOnDate(habit, cursor)) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
};

const pickPinnedTaskWidget = (widgets, homePreferences) => {
  const listWidgets = (widgets || []).filter((widget) => widget.type === "list");
  if (!listWidgets.length) return null;

  const pinnedId = homePreferences?.pinnedTaskWidgetId;
  return listWidgets.find((widget) => widget.id === pinnedId) || listWidgets[0];
};

export const buildHomeWidgetSnapshotFromState = ({
  habits = [],
  widgets = [],
  homePreferences = {},
} = {}) => {
  const today = new Date();
  const streakDays = habits.reduce(
    (maxStreak, habit) => Math.max(maxStreak, habitCurrentStreak(habit)),
    0,
  );

  const habitsDoneToday = habits.filter((habit) => isHabitCompletedOnDate(habit, today)).length;
  const habitsTotalToday = habits.length;

  const nextHabit = habits.find((habit) => !isHabitCompletedOnDate(habit, today));

  const pinnedWidget = pickPinnedTaskWidget(widgets, homePreferences);
  const pendingTasks = (pinnedWidget?.items || []).filter((task) => !task.completed);

  return {
    updatedAt: new Date().toISOString(),
    streakDays,
    habitsDoneToday,
    habitsTotalToday,
    nextHabitTitle: nextHabit?.title || "All habits complete",
    taskWidgetTitle: pinnedWidget?.title || "Tasks",
    pendingTaskCount: pendingTasks.length,
    nextTasks: pendingTasks.slice(0, 3).map((task) => task.title),
  };
};

export const persistHomeWidgetSnapshot = (snapshot) => {
  setItem(HOME_WIDGET_SNAPSHOT_KEY, snapshot);
};

export const loadHomeWidgetSnapshot = () => {
  const stored = getItem(HOME_WIDGET_SNAPSHOT_KEY);

  if (stored && typeof stored === "object") {
    return {
      updatedAt: stored.updatedAt || new Date().toISOString(),
      streakDays: Number(stored.streakDays || 0),
      habitsDoneToday: Number(stored.habitsDoneToday || 0),
      habitsTotalToday: Number(stored.habitsTotalToday || 0),
      nextHabitTitle: stored.nextHabitTitle || "No habit selected",
      taskWidgetTitle: stored.taskWidgetTitle || "Tasks",
      pendingTaskCount: Number(stored.pendingTaskCount || 0),
      nextTasks: Array.isArray(stored.nextTasks) ? stored.nextTasks.slice(0, 3) : [],
    };
  }

  const habits = getItem("habits") || [];
  const widgets = getItem("widgets") || [];
  const homePreferences = getItem("homePreferences") || {};

  return buildHomeWidgetSnapshotFromState({ habits, widgets, homePreferences });
};
