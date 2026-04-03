import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { Flower2, Droplets, Dumbbell } from "lucide-react-native";
import { getItem, setItem, clearAll } from "../utils/database";
import { WALLPAPER_MAP } from "../constants/wallpapers";
import { cancelScheduledNotifications } from "../utils/notifications";

// ==========================================
// ICON REGISTRY (serialise ←→ component)
// ==========================================
const ICON_MAP = { Flower2, Droplets, Dumbbell };
const ICON_TO_NAME = new Map(Object.entries(ICON_MAP).map(([n, c]) => [c, n]));

// ==========================================
// WEEK KEY HELPER
// ==========================================
// Returns the Monday date string "YYYY-MM-DD" for the week containing `date`.
export const getWeekKey = (date) => {
  const d = new Date(date ?? Date.now());
  const day = d.getDay(); // 0=Sun
  const diff = (day + 6) % 7; // days since Monday
  const monday = new Date(d);
  monday.setDate(d.getDate() - diff);
  const y = monday.getFullYear();
  const m = String(monday.getMonth() + 1).padStart(2, "0");
  const dd = String(monday.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
};

const getDayIndex = (date) => {
  const day = new Date(date).getDay();
  return day === 0 ? 6 : day - 1;
};

const startOfDay = (date = new Date()) => {
  const value = new Date(date);
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
};

const addDays = (date, amount) => {
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + amount);
  return nextDate;
};

const addCheckedDate = (checkedDays, date) => {
  const weekKey = getWeekKey(date);
  const dayIndex = getDayIndex(date);
  const nextWeek = checkedDays[weekKey] ? [...checkedDays[weekKey]] : [];

  if (!nextWeek.includes(dayIndex)) {
    nextWeek.push(dayIndex);
    nextWeek.sort((left, right) => left - right);
  }

  return {
    ...checkedDays,
    [weekKey]: nextWeek,
  };
};

const buildCheckedDays = (dates) =>
  dates.reduce((checkedDays, date) => addCheckedDate(checkedDays, date), {});

const buildCounterHistory = (entries, target) =>
  entries.reduce(
    (state, { date, count }) => {
      const weekKey = getWeekKey(date);
      const dayIndex = getDayIndex(date);

      return {
        counters: {
          ...state.counters,
          [weekKey]: {
            ...(state.counters[weekKey] || {}),
            [dayIndex]: count,
          },
        },
        checkedDays:
          count >= target
            ? addCheckedDate(state.checkedDays, date)
            : state.checkedDays,
      };
    },
    { counters: {}, checkedDays: {} },
  );

const DEFAULT_FOCUS_TASKS = [
  { id: "focus-deep-work", name: "Deep Work", focus: 50, break: 10 },
  { id: "focus-study", name: "Study", focus: 25, break: 5 },
  { id: "focus-custom", name: "Custom", focus: 25, break: 5 },
];

const DEFAULT_FOCUS_PREFERENCES = {
  soundEnabled: true,
  vibrationEnabled: true,
  autoStartBreaks: false,
  tickSound: false,
};

const normaliseFocusTask = (task, fallbackId) => {
  const focus = Number(task?.focus);
  const breakMinutes = Number(task?.break);

  return {
    id: String(task?.id ?? fallbackId),
    name:
      typeof task?.name === "string" && task.name.trim().length > 0
        ? task.name
        : "Routine",
    focus: Number.isFinite(focus) ? Math.max(1, Math.round(focus)) : 25,
    break: Number.isFinite(breakMinutes)
      ? Math.max(1, Math.round(breakMinutes))
      : 5,
  };
};

const ensureCustomFocusTask = (tasks) => {
  if (tasks.some((task) => task.name === "Custom")) return tasks;
  return [...tasks, { ...DEFAULT_FOCUS_TASKS[2] }];
};

const normaliseFocusTasks = (tasks, fallbackTasks) => {
  if (!Array.isArray(tasks) || tasks.length === 0) {
    return fallbackTasks.map((task) => ({ ...task }));
  }

  const normalised = tasks.map((task, index) =>
    normaliseFocusTask(task, `focus-task-${index}`),
  );

  if (normalised.length === 0) {
    return fallbackTasks.map((task) => ({ ...task }));
  }

  return ensureCustomFocusTask(normalised);
};

const normaliseFocusPreferences = (prefs, fallbackPrefs) => ({
  soundEnabled:
    typeof prefs?.soundEnabled === "boolean"
      ? prefs.soundEnabled
      : fallbackPrefs.soundEnabled,
  vibrationEnabled:
    typeof prefs?.vibrationEnabled === "boolean"
      ? prefs.vibrationEnabled
      : fallbackPrefs.vibrationEnabled,
  autoStartBreaks:
    typeof prefs?.autoStartBreaks === "boolean"
      ? prefs.autoStartBreaks
      : fallbackPrefs.autoStartBreaks,
  tickSound:
    typeof prefs?.tickSound === "boolean"
      ? prefs.tickSound
      : fallbackPrefs.tickSound,
});

const createInitialFocusTasks = () =>
  DEFAULT_FOCUS_TASKS.map((task) => ({ ...task }));

const createInitialHabits = () => [
  {
    id: "h_default_1",
    title: "Read 10 pages",
    subtitle: "Everyday",
    icon: "book", // Resolves to fallback if needed, but AppContext mostly passes raw objects
    color: "#3FC1C9",
    checkedDays: {},
    habitType: "check",
  },
  {
    id: "h_default_2",
    title: "Drink Water",
    subtitle: "Everyday",
    icon: "activity",
    color: "#FC5185",
    checkedDays: {},
    habitType: "counter",
    counterTarget: 8,
    counterUnit: "glasses",
    counters: {},
  },
  {
    id: "h_default_3",
    title: "Deep Work",
    subtitle: "Everyday",
    icon: "target",
    color: "#364F6B",
    checkedDays: {},
    habitType: "timer",
    timerHours: 0,
    timerMinutes: 45,
    timerElapsed: {},
  },
];

const createInitialWidgets = () => [
  {
    id: "w_default_1",
    type: "list",
    title: "Tasks",
    iconName: "tasks",
    items: [
      { id: "t1", title: "Review pull requests", completed: false },
      { id: "t2", title: "Update documentation", completed: false },
    ],
  },
  {
    id: "w_default_2",
    type: "list",
    title: "Tomorrow",
    iconName: "calendar",
    items: [{ id: "t3", title: "Team sync meeting", completed: false }],
  },
  {
    id: "w_default_3",
    type: "note",
    title: "Journal",
    iconName: "note",
    content: "Reflect on today's progress...",
  },
  {
    id: "w_default_4",
    type: "list",
    title: "Movies",
    iconName: "star",
    items: [
      { id: "t4", title: "Inception", completed: false },
      { id: "t5", title: "Dune", completed: false },
    ],
  },
  {
    id: "w_default_5",
    type: "list",
    title: "Shopping",
    iconName: "cart",
    items: [{ id: "t6", title: "Coffee beans", completed: false }],
  },
];

const createInitialFocusPreferences = () => ({ ...DEFAULT_FOCUS_PREFERENCES });

const createInitialHomePreferences = () => ({});

const createInitialSelectedBackground = () => null;

const buildInitialState = () => ({
  habits: createInitialHabits(),
  widgets: createInitialWidgets(),
  focusTasks: createInitialFocusTasks(),
  focusPreferences: createInitialFocusPreferences(),
  homePreferences: createInitialHomePreferences(),
  selectedBackground: createInitialSelectedBackground(),
});

// ==========================================
// INITIAL DATA (used on first launch only)
// ==========================================

// ==========================================
// SERIALISATION HELPERS
// ==========================================

// Habits: strip the React-component `icon`, store `iconName` string instead
const serialiseHabits = (habits) =>
  habits.map(({ icon, ...rest }) => ({
    ...rest,
    iconName: ICON_TO_NAME.get(icon) ?? "Flower2",
  }));

const deserialiseHabits = (rows) =>
  rows.map(({ iconName, checkedDays, ...rest }) => ({
    ...rest,
    icon: ICON_MAP[iconName] ?? Flower2,
    // Migrate: flat array → weekly map (for data saved before the weekly update)
    checkedDays: Array.isArray(checkedDays)
      ? { [getWeekKey()]: checkedDays }
      : (checkedDays ?? {}),
  }));

// Background: strip `source` (a require number), store just the `id`
const serialiseBg = (bg) => (bg ? { id: bg.id } : null);

const deserialiseBg = (stored) => {
  if (!stored?.id) return null;
  return WALLPAPER_MAP[stored.id] ?? null;
};

// ==========================================
// LOAD from SQLite (synchronous – no flash)
// ==========================================
function loadInitialState() {
  try {
    const defaults = buildInitialState();
    const habits = getItem("habits");
    const widgets = getItem("widgets");
    const focusTasks = getItem("focusTasks");
    const focusPrefs = getItem("focusPreferences");
    const homePrefs = getItem("homePreferences");
    const bg = getItem("selectedBackground");

    return {
      habits: habits ? deserialiseHabits(habits) : defaults.habits,
      widgets: widgets ?? defaults.widgets,
      focusTasks: normaliseFocusTasks(focusTasks, defaults.focusTasks),
      focusPreferences: normaliseFocusPreferences(
        focusPrefs,
        defaults.focusPreferences,
      ),
      homePreferences: homePrefs ?? defaults.homePreferences,
      selectedBackground: bg
        ? (deserialiseBg(bg) ?? defaults.selectedBackground)
        : defaults.selectedBackground,
      focusStats: getItem("focusStats") ?? {},
    };
  } catch (e) {
    console.warn("[AppContext] loadInitialState failed, using defaults:", e);
    return { ...buildInitialState(), focusStats: {} };
  }
}

// ==========================================
// CONTEXT
// ==========================================

const AppContext = createContext(null);

export const useAppContext = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext must be used within AppProvider");
  return ctx;
};

export const AppProvider = ({ children }) => {
  // Load persisted data synchronously (runs once, before first paint)
  const initial = useRef(loadInitialState()).current;

  // --- State ---
  const [habits, setHabits] = useState(initial.habits);
  const [widgets, setWidgets] = useState(initial.widgets);
  const [focusTasks, setFocusTasks] = useState(initial.focusTasks);
  const [focusPreferences, setFocusPreferences] = useState(
    initial.focusPreferences,
  );
  const [homePreferences, setHomePreferences] = useState(
    initial.homePreferences,
  );
  const [selectedBackground, setSelectedBackground] = useState(
    initial.selectedBackground,
  );
  const [focusStats, setFocusStats] = useState(initial.focusStats);

  // Transient — not persisted
  const [activeTimer, setActiveTimer] = useState(null);

  // ── Auto-persist on state changes ──────────────────────────────────────────
  const mounted = useRef(false);
  const latestWidgetSnapshot = useRef(null);
  const habitsTimeoutRef = useRef(null);
  const widgetsTimeoutRef = useRef(null);

  useEffect(() => {
    if (!mounted.current) return;

    if (habitsTimeoutRef.current) clearTimeout(habitsTimeoutRef.current);
    habitsTimeoutRef.current = setTimeout(() => {
      setItem("habits", serialiseHabits(habits));
    }, 1000);
  }, [habits]);

  useEffect(() => {
    if (!mounted.current) return;

    if (widgetsTimeoutRef.current) clearTimeout(widgetsTimeoutRef.current);
    widgetsTimeoutRef.current = setTimeout(() => {
      setItem("widgets", widgets);
    }, 1000);
  }, [widgets]);

  useEffect(() => {
    if (!mounted.current) return;
    setItem("focusTasks", focusTasks);
  }, [focusTasks]);

  useEffect(() => {
    if (!mounted.current) return;
    setItem("focusPreferences", focusPreferences);
  }, [focusPreferences]);

  useEffect(() => {
    if (!mounted.current) return;
    setItem("homePreferences", homePreferences);
  }, [homePreferences]);

  useEffect(() => {
    if (!mounted.current) return;
    setItem("selectedBackground", serialiseBg(selectedBackground));
  }, [selectedBackground]);

  useEffect(() => {
    if (!mounted.current) return;
    setItem("focusStats", focusStats);
  }, [focusStats]);

  // Flip AFTER all persist effects have run (declared last on purpose)
  useEffect(() => {
    mounted.current = true;
  }, []);

  // ── Focus Stats Helpers ───────────────────────────────────────────────────
  const addFocusTime = useCallback((seconds) => {
    const dateKey = new Date().toISOString().split("T")[0];
    setFocusStats((prev) => ({
      ...prev,
      [dateKey]: (prev[dateKey] || 0) + seconds,
    }));
  }, []);

  const getDailyFocusTime = useCallback(
    (date = new Date()) => {
      const dateKey = date.toISOString().split("T")[0];
      return focusStats[dateKey] || 0;
    },
    [focusStats],
  );

  // ── Timer helpers (unchanged) ──────────────────────────────────────────────

  const startTimer = useCallback((taskName, totalSeconds) => {
    setActiveTimer({
      taskName,
      totalSeconds,
      remainingSeconds: totalSeconds,
      isRunning: true,
    });
  }, []);

  const updateTimerRemaining = useCallback((remainingSeconds) => {
    setActiveTimer((prev) => (prev ? { ...prev, remainingSeconds } : null));
  }, []);

  const updateTimerRunning = useCallback((isRunning) => {
    setActiveTimer((prev) => (prev ? { ...prev, isRunning } : null));
  }, []);

  const clearTimer = useCallback(() => {
    setActiveTimer(null);
  }, []);

  // ── Mark a specific habit's today as done (called from Focus page) ──────────
  const markHabitDayDone = useCallback((habitId) => {
    const wk = getWeekKey();
    const d = new Date().getDay();
    const dayIndex = d === 0 ? 6 : d - 1;
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const days = h.checkedDays?.[wk] || [];
        if (days.includes(dayIndex)) return h;
        return {
          ...h,
          checkedDays: { ...h.checkedDays, [wk]: [...days, dayIndex] },
        };
      }),
    );
  }, []);

  // ── Clear all data (factory reset → initial defaults) ──────────────────────
  const clearAllData = useCallback(async () => {
    const defaults = buildInitialState();
    const habitNotificationIds = habits.flatMap(
      (habit) => habit.reminder?.notificationIds || [],
    );
    const taskNotificationIds = widgets.flatMap((widget) =>
      (widget.items || []).flatMap(
        (task) => task.reminder?.notificationIds || [],
      ),
    );

    await cancelScheduledNotifications([
      ...habitNotificationIds,
      ...taskNotificationIds,
    ]);
    clearAll();
    setHabits(defaults.habits);
    setWidgets(defaults.widgets);
    setFocusTasks(defaults.focusTasks);
    setFocusPreferences(defaults.focusPreferences);
    setHomePreferences(defaults.homePreferences);
    setSelectedBackground(defaults.selectedBackground);
    setFocusStats({});
    setActiveTimer(null);
  }, [habits, widgets]);

  return (
    <AppContext.Provider
      value={{
        habits,
        setHabits,
        widgets,
        setWidgets,
        focusTasks,
        setFocusTasks,
        focusPreferences,
        setFocusPreferences,
        homePreferences,
        setHomePreferences,
        selectedBackground,
        setSelectedBackground,
        focusStats,
        addFocusTime,
        getDailyFocusTime,
        activeTimer,
        startTimer,
        updateTimerRemaining,
        updateTimerRunning,
        clearTimer,
        clearAllData,
        markHabitDayDone,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export default AppContext;
