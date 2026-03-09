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
// Journal folders start empty — user creates their own
const INITIAL_JOURNAL_FOLDERS = [];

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

// ==========================================
// INITIAL DATA (used on first launch only)
// ==========================================

const INITIAL_HABITS = [
  {
    id: "h1",
    title: "Morning Meditation",
    subtitle: "Everyday",
    icon: Flower2,
    color: "#9B59B6",
    habitType: "timer",
    timerHours: 0,
    timerMinutes: 10,
    timerElapsed: {},
    checkedDays: {},
  },
  {
    id: "h2",
    title: "Drink Water",
    subtitle: "Everyday",
    icon: Droplets,
    color: "#3498DB",
    habitType: "counter",
    counterTarget: 8,
    counterUnit: "glasses",
    counters: {},
    checkedDays: {},
  },
  {
    id: "h3",
    title: "Evening Workout",
    subtitle: "Weekdays",
    icon: Dumbbell,
    color: "#E74C3C",
    habitType: "check",
    checkedDays: {},
  },
];

const INITIAL_WIDGETS = [
  {
    id: "w1",
    iconName: "tasks",
    title: "Today's Tasks",
    type: "list",
    items: [
      { id: "t1", title: "Plan the day", completed: false },
      { id: "t2", title: "Read for 20 minutes", completed: false },
      { id: "t3", title: "Review weekly goals", completed: false },
    ],
  },
  {
    id: "w2",
    iconName: "star",
    title: "Work",
    type: "list",
    items: [
      { id: "t4", title: "Check emails & messages", completed: false },
      { id: "t5", title: "Deep work session", completed: false },
      { id: "t6", title: "Team standup", completed: false },
    ],
  },
  {
    id: "w3",
    iconName: "note",
    title: "Quick Notes",
    type: "note",
    content: "",
    placeholder: "Jot down your thoughts...",
  },
];

const INITIAL_FOCUS_TASKS = [
  { id: "1", name: "Study",    focus: 25, break: 5  },
  { id: "2", name: "Read",     focus: 20, break: 5  },
  { id: "3", name: "Work",     focus: 50, break: 10 },
  { id: "4", name: "Exercise", focus: 15, break: 3  },
  { id: "5", name: "Meditate", focus: 10, break: 2  },
  { id: "6", name: "Custom",   focus: 30, break: 5  },
];

const INITIAL_FOCUS_PREFERENCES = {
  soundEnabled: true,
  vibrationEnabled: true,
  autoStartBreaks: false,
  tickSound: false,
};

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
    const habits       = getItem("habits");
    const widgets      = getItem("widgets");
    const focusTasks   = getItem("focusTasks");
    const focusPrefs   = getItem("focusPreferences");
    const bg           = getItem("selectedBackground");
    const journalFolders = getItem("journalFolders");
    const journalCategories = getItem("journalCategories");

    return {
      habits:             habits       ? deserialiseHabits(habits) : INITIAL_HABITS,
      widgets:            widgets      ?? INITIAL_WIDGETS,
      focusTasks:         focusTasks   ?? INITIAL_FOCUS_TASKS,
      focusPreferences:   focusPrefs   ?? INITIAL_FOCUS_PREFERENCES,
      selectedBackground: deserialiseBg(bg),
      journalFolders:     journalFolders ?? INITIAL_JOURNAL_FOLDERS,
      journalCategories:  journalCategories ?? [],
    };
  } catch (e) {
    console.warn("[AppContext] loadInitialState failed, using defaults:", e);
    return {
      habits: INITIAL_HABITS,
      widgets: INITIAL_WIDGETS,
      focusTasks: INITIAL_FOCUS_TASKS,
      focusPreferences: INITIAL_FOCUS_PREFERENCES,
      selectedBackground: null,
      journalFolders: INITIAL_JOURNAL_FOLDERS,
      journalCategories: [],
    };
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
  const [habits, setHabits]                     = useState(initial.habits);
  const [widgets, setWidgets]                    = useState(initial.widgets);
  const [focusTasks, setFocusTasks]              = useState(initial.focusTasks);
  const [focusPreferences, setFocusPreferences]  = useState(initial.focusPreferences);
  const [selectedBackground, setSelectedBackground] = useState(initial.selectedBackground);

  const [journalFolders, setJournalFolders]      = useState(initial.journalFolders);
  const [journalCategories, setJournalCategories] = useState(initial.journalCategories);

  // Transient — not persisted
  const [activeTimer, setActiveTimer]            = useState(null);

  // ── Auto-persist on state changes ──────────────────────────────────────────
  // `mounted` stays false during the entire first effect cycle, so we never
  // write the initial (just-loaded-from-DB) values back. The final useEffect
  // with [] deps flips it to true after mount.
  const mounted = useRef(false);

  useEffect(() => {
    if (!mounted.current) return;
    setItem("habits", serialiseHabits(habits));
  }, [habits]);

  useEffect(() => {
    if (!mounted.current) return;
    setItem("widgets", widgets);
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
    setItem("selectedBackground", serialiseBg(selectedBackground));
  }, [selectedBackground]);

  useEffect(() => {
    if (!mounted.current) return;
    setItem("journalFolders", journalFolders);
  }, [journalFolders]);

  useEffect(() => {
    if (!mounted.current) return;
    setItem("journalCategories", journalCategories);
  }, [journalCategories]);

  // Flip AFTER all persist effects have run (declared last on purpose)
  useEffect(() => { mounted.current = true; }, []);

  // ── Timer helpers (unchanged) ──────────────────────────────────────────────
  const startTimer = useCallback((taskName, totalSeconds) => {
    setActiveTimer({ taskName, totalSeconds, remainingSeconds: totalSeconds, isRunning: true });
  }, []);

  const updateTimerRemaining = useCallback((remainingSeconds) => {
    setActiveTimer((prev) => prev ? { ...prev, remainingSeconds } : null);
  }, []);

  const updateTimerRunning = useCallback((isRunning) => {
    setActiveTimer((prev) => prev ? { ...prev, isRunning } : null);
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
        return { ...h, checkedDays: { ...h.checkedDays, [wk]: [...days, dayIndex] } };
      }),
    );
  }, []);

  // ── Clear all data (factory reset → initial defaults) ──────────────────────
  const clearAllData = useCallback(() => {
    clearAll();
    setHabits(INITIAL_HABITS);
    setWidgets(INITIAL_WIDGETS);
    setFocusTasks(INITIAL_FOCUS_TASKS);
    setFocusPreferences(INITIAL_FOCUS_PREFERENCES);
    setSelectedBackground(null);
    setJournalFolders([]);
    setJournalCategories([]);
    setActiveTimer(null);
  }, []);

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
        selectedBackground,
        setSelectedBackground,
        journalFolders,
        setJournalFolders,
        journalCategories,
        setJournalCategories,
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
