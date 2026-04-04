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
import { theme as defaultTheme } from "../constants/theme";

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

export const getDateKey = (date) => {
  const d = new Date(date ?? Date.now());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
};

const getDayIndex = (date) => {
  const day = new Date(date).getDay();
  return day === 0 ? 6 : day - 1;
};

const DEFAULT_FOCUS_TASKS = [
  { id: "focus-meditation", name: "Meditation", focus: 10, break: 5 },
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
    iconName: "book",
    color: "#3FC1C9",
    checkedDays: {},
    habitType: "check",
    createdAt: "2020-01-01",
  },
  {
    id: "h_default_2",
    title: "Drink Water",
    subtitle: "Everyday",
    iconName: "activity",
    color: "#FC5185",
    checkedDays: {},
    habitType: "counter",
    counterTarget: 8,
    counterUnit: "glasses",
    counters: {},
    createdAt: "2020-01-01",
  },
  {
    id: "h_default_3",
    title: "Meditation",
    subtitle: "Everyday",
    iconName: "heart",
    color: "#364F6B",
    checkedDays: {},
    habitType: "timer",
    timerHours: 0,
    timerMinutes: 10,
    linkedRoutineId: "focus-meditation",
    timerElapsed: {},
    createdAt: "2020-01-01",
  },
];

const createInitialWidgets = () => [
  {
    id: "w_default_1",
    type: "list",
    title: "Tasks",
    iconName: "tasks",
    items: [
      { id: "t1", title: "Review pull requests", completed: false, createdAt: "2020-01-01" },
      { id: "t2", title: "Update documentation", completed: false, createdAt: "2020-01-01" },
    ],
  },
  {
    id: "w_default_2",
    type: "list",
    title: "Tomorrow",
    iconName: "calendar",
    items: [{ id: "t3", title: "Team sync meeting", completed: false, createdAt: "2020-01-01" }],
  },
  {
    id: "w_default_3",
    type: "note",
    title: "Journal",
    iconName: "note",
    content: "Reflect on today's progress...",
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
  customBackgrounds: [],
  theme: defaultTheme,
  points: 100,
  streak: 0,
  lastEarnedDate: null,
  dailyEarnedPoints: 0,
  earnedTodayIds: [], 
  onboardingGuides: {},
});

// ==========================================
// SERIALISATION HELPERS
// ==========================================

const serialiseHabits = (habits) =>
  habits.map(({ icon, ...rest }) => ({
    ...rest,
    iconName: rest.iconName || (ICON_TO_NAME.get(icon) ?? "Flower2"),
  }));

const deserialiseHabits = (rows) =>
  rows.map(({ iconName, checkedDays, ...rest }) => ({
    ...rest,
    icon: ICON_MAP[iconName] ?? Flower2,
    checkedDays: Array.isArray(checkedDays)
      ? { [getWeekKey()]: checkedDays }
      : (checkedDays ?? {}),
  }));

const serialiseBg = (bg) => (bg ? { id: bg.id } : null);

const deserialiseBg = (stored, customBgs = []) => {
  if (!stored?.id) return null;
  const preset = WALLPAPER_MAP[stored.id];
  if (preset) return preset;
  return customBgs.find((b) => b.id === stored.id) ?? null;
};

// ==========================================
// LOAD from SQLite
// ==========================================
function loadInitialState() {
  try {
    const defaults = buildInitialState();
    const habits = getItem("habits");
    const widgets = getItem("widgets");
    const focusTasks = getItem("focusTasks");
    const focusPrefs = getItem("focusPreferences");
    const homePrefs = getItem("homePreferences");
    const customBgs = getItem("customBackgrounds") || [];
    const bg = getItem("selectedBackground");
    const savedTheme = getItem("theme");
    const points = getItem("points");
    const streak = getItem("streak");
    const lastEarnedDate = getItem("lastEarnedDate");
    const dailyEarnedPoints = getItem("dailyEarnedPoints");
    const earnedTodayIds = getItem("earnedTodayIds");
    const onboardingGuides = getItem("onboardingGuides");

    const today = new Date().toISOString().split("T")[0];
    const isNewDay = lastEarnedDate !== today;

    return {
      habits: habits ? deserialiseHabits(habits) : defaults.habits,
      widgets: widgets ?? defaults.widgets,
      focusTasks: normaliseFocusTasks(focusTasks, defaults.focusTasks),
      focusPreferences: normaliseFocusPreferences(
        focusPrefs,
        defaults.focusPreferences,
      ),
      homePreferences: homePrefs ?? defaults.homePreferences,
      customBackgrounds: customBgs,
      selectedBackground: bg
        ? (deserialiseBg(bg, customBgs) ?? defaults.selectedBackground)
        : defaults.selectedBackground,
      focusStats: getItem("focusStats") ?? {},
      theme: savedTheme ?? defaults.theme,
      points: points !== null ? points : defaults.points,
      streak: streak !== null ? streak : defaults.streak,
      lastEarnedDate: lastEarnedDate ?? defaults.lastEarnedDate,
      dailyEarnedPoints: isNewDay ? 0 : (dailyEarnedPoints ?? 0),
      earnedTodayIds: isNewDay ? [] : (earnedTodayIds ?? []),
      onboardingGuides: onboardingGuides ?? defaults.onboardingGuides,
    };
  } catch (e) {
    console.warn("[AppContext] loadInitialState failed:", e);
    return { ...buildInitialState(), focusStats: {} };
  }
}

const AppContext = createContext(null);

export const useAppContext = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext must be used within AppProvider");
  return ctx;
};

export const AppProvider = ({ children }) => {
  const initial = useRef(loadInitialState()).current;

  const [habits, setHabits] = useState(initial.habits);
  const [widgets, setWidgets] = useState(initial.widgets);
  const [focusTasks, setFocusTasks] = useState(initial.focusTasks);
  const [focusPreferences, setFocusPreferences] = useState(initial.focusPreferences);
  const [homePreferences, setHomePreferences] = useState(initial.homePreferences);
  const [customBackgrounds, setCustomBackgrounds] = useState(initial.customBackgrounds);
  const [selectedBackground, setSelectedBackground] = useState(initial.selectedBackground);
  const [focusStats, setFocusStats] = useState(initial.focusStats);
  const [theme, setTheme] = useState(initial.theme);
  const [points, setPoints] = useState(initial.points);
  const [streak, setStreak] = useState(initial.streak);
  const [lastEarnedDate, setLastEarnedDate] = useState(initial.lastEarnedDate);
  const [dailyEarnedPoints, setDailyEarnedPoints] = useState(initial.dailyEarnedPoints);
  const [earnedTodayIds, setEarnedTodayIds] = useState(initial.earnedTodayIds);
  const [onboardingGuides, setOnboardingGuides] = useState(initial.onboardingGuides);

  const [activeTimer, setActiveTimer] = useState(null);

  const mounted = useRef(false);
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

  useEffect(() => { if (mounted.current) setItem("focusTasks", focusTasks); }, [focusTasks]);
  useEffect(() => { if (mounted.current) setItem("focusPreferences", focusPreferences); }, [focusPreferences]);
  useEffect(() => { if (mounted.current) setItem("homePreferences", homePreferences); }, [homePreferences]);
  useEffect(() => { if (mounted.current) setItem("customBackgrounds", customBackgrounds); }, [customBackgrounds]);
  useEffect(() => { if (mounted.current) setItem("selectedBackground", serialiseBg(selectedBackground)); }, [selectedBackground]);
  useEffect(() => { if (mounted.current) setItem("focusStats", focusStats); }, [focusStats]);
  useEffect(() => { if (mounted.current) setItem("theme", theme); }, [theme]);
  useEffect(() => { if (mounted.current) setItem("points", points); }, [points]);
  useEffect(() => { if (mounted.current) setItem("streak", streak); }, [streak]);
  useEffect(() => { if (mounted.current) setItem("lastEarnedDate", lastEarnedDate); }, [lastEarnedDate]);
  useEffect(() => { if (mounted.current) setItem("dailyEarnedPoints", dailyEarnedPoints); }, [dailyEarnedPoints]);
  useEffect(() => { if (mounted.current) setItem("earnedTodayIds", earnedTodayIds); }, [earnedTodayIds]);
  useEffect(() => { if (mounted.current) setItem("onboardingGuides", onboardingGuides); }, [onboardingGuides]);

  useEffect(() => {
    mounted.current = true;
    checkDailyStreak();
  }, []);

  const checkDailyStreak = useCallback(() => {
    const today = getDateKey();
    const lastDate = getItem("lastEarnedDate");

    if (lastDate === today) return;

    const d = new Date();
    d.setDate(d.getDate() - 1);
    const yesterdayStr = getDateKey(d);

    if (lastDate === yesterdayStr) {
      const nextStreak = (getItem("streak") || 0) + 1;
      const bonus = 20 * nextStreak;
      setStreak(nextStreak);
      setPoints((p) => p + bonus);
      setLastEarnedDate(today);
      setDailyEarnedPoints(0);
      setEarnedTodayIds([]);
    } else {
      setStreak(1);
      setPoints((p) => p + 20);
      setLastEarnedDate(today);
      setDailyEarnedPoints(0);
      setEarnedTodayIds([]);
    }
  }, []);

  const earnPoints = useCallback((amount, sourceId = null) => {
    const LIMIT = 50;
    if (dailyEarnedPoints >= LIMIT) return false;
    
    const remainingToLimit = LIMIT - dailyEarnedPoints;
    const actualEarned = Math.min(amount, remainingToLimit);

    if (sourceId) {
      if (earnedTodayIds.includes(sourceId)) return false;
      setEarnedTodayIds((prev) => [...prev, sourceId]);
    }

    setPoints((p) => p + actualEarned);
    setDailyEarnedPoints((p) => p + actualEarned);
    return true;
  }, [dailyEarnedPoints, earnedTodayIds]);

  const spendPoints = useCallback((amount) => {
    if (points < amount) return false;
    setPoints((p) => p - amount);
    return true;
  }, [points]);

  const markGuideAsSeen = useCallback((guideKey) => {
    setOnboardingGuides((prev) => ({ ...prev, [guideKey]: true }));
  }, []);

  const addFocusTime = useCallback((seconds) => {
    const dateKey = getDateKey();
    setFocusStats((prev) => ({
      ...prev,
      [dateKey]: (prev[dateKey] || 0) + seconds,
    }));
  }, []);

  const getDailyFocusTime = useCallback((date = new Date()) => {
    const dateKey = getDateKey(date);
    return focusStats[dateKey] || 0;
  }, [focusStats]);

  const updateTheme = useCallback((newTheme) => {
    setTheme(newTheme);
  }, []);

  const addCustomBackground = useCallback((uri) => {
    const newBg = {
      id: `custom_${Date.now()}`,
      title: "Custom",
      type: "Static",
      author: "User",
      source: { uri },
    };
    setCustomBackgrounds((prev) => [newBg, ...prev]);
    setSelectedBackground(newBg);
  }, []);

  const deleteCustomBackground = useCallback((id) => {
    setCustomBackgrounds((prev) => prev.filter((bg) => bg.id !== id));
    setSelectedBackground((prev) => (prev?.id === id ? null : prev));
  }, []);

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

  const isEligibleForPoints = useCallback((item) => {
    if (!item.createdAt) return true; // Legacy items are eligible
    const createdDate = getDateKey(new Date(item.createdAt));
    const today = getDateKey();
    return createdDate !== today; // Must be created before today
  }, []);

  const markHabitDayDone = useCallback((habitId) => {
    const wk = getWeekKey();
    const d = new Date().getDay();
    const dayIndex = d === 0 ? 6 : d - 1;
    let habitToReward = null;

    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const days = h.checkedDays?.[wk] || [];
        if (days.includes(dayIndex)) return h;
        habitToReward = h;
        return {
          ...h,
          checkedDays: { ...h.checkedDays, [wk]: [...days, dayIndex] },
        };
      }),
    );

    if (habitToReward && isEligibleForPoints(habitToReward)) {
      earnPoints(10, habitId);
    }
  }, [earnPoints, isEligibleForPoints]);

  const toggleHabitDay = useCallback((habitId, weekKey, dayIndex, isChecked) => {
    let habitToReward = null;
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const days = h.checkedDays?.[weekKey] || [];
        let nextDays;
        if (isChecked) {
          if (days.includes(dayIndex)) return h;
          nextDays = [...days, dayIndex];
          habitToReward = h;
        } else {
          nextDays = days.filter((d) => d !== dayIndex);
        }
        return {
          ...h,
          checkedDays: { ...h.checkedDays, [weekKey]: nextDays },
        };
      }),
    );

    if (isChecked && habitToReward && isEligibleForPoints(habitToReward)) {
      earnPoints(10, habitId);
    }
  }, [earnPoints, isEligibleForPoints]);

  const toggleTaskStatus = useCallback((widgetId, taskId, isCompleted) => {
    let taskToReward = null;
    setWidgets((prev) =>
      prev.map((w) => {
        if (w.id !== widgetId) return w;
        return {
          ...w,
          items: w.items.map((t) => {
            if (t.id === taskId) {
              if (isCompleted && !t.completed) taskToReward = t;
              return { ...t, completed: isCompleted };
            }
            return t;
          }),
        };
      }),
    );

    if (isCompleted && taskToReward && isEligibleForPoints(taskToReward)) {
      earnPoints(5, taskId);
    }
  }, [earnPoints, isEligibleForPoints]);

  const clearAllData = useCallback(async () => {
    const defaults = buildInitialState();
    const habitNotificationIds = habits.flatMap((h) => h.reminder?.notificationIds || []);
    await cancelScheduledNotifications(habitNotificationIds);
    clearAll();
    setHabits(defaults.habits);
    setWidgets(defaults.widgets);
    setFocusTasks(defaults.focusTasks);
    setFocusPreferences(defaults.focusPreferences);
    setHomePreferences(defaults.homePreferences);
    setCustomBackgrounds(defaults.customBackgrounds);
    setSelectedBackground(defaults.selectedBackground);
    setTheme(defaults.theme);
    setPoints(defaults.points);
    setStreak(defaults.streak);
    setLastEarnedDate(defaults.lastEarnedDate);
    setDailyEarnedPoints(defaults.dailyEarnedPoints);
    setEarnedTodayIds(defaults.earnedTodayIds);
    setOnboardingGuides(defaults.onboardingGuides);
    setFocusStats({});
    setActiveTimer(null);
  }, [habits]);

  return (
    <AppContext.Provider
      value={{
        habits, setHabits,
        widgets, setWidgets,
        focusTasks, setFocusTasks,
        focusPreferences, setFocusPreferences,
        homePreferences, setHomePreferences,
        customBackgrounds, addCustomBackground, deleteCustomBackground,
        selectedBackground, setSelectedBackground,
        focusStats, addFocusTime, getDailyFocusTime,
        activeTimer, startTimer, updateTimerRemaining, updateTimerRunning, clearTimer,
        clearAllData, markHabitDayDone,
        theme, updateTheme,
        points, earnPoints, spendPoints,
        streak, toggleHabitDay, toggleTaskStatus, dailyEarnedPoints,
        onboardingGuides, markGuideAsSeen,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export default AppProvider;
