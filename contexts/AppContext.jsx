import React, { createContext, useContext, useState, useCallback } from "react";
import { Flower2, Droplets, Dumbbell } from "lucide-react-native";

// ==========================================
// INITIAL DATA (shared source of truth)
// ==========================================

const INITIAL_HABITS = [
  {
    id: "h1",
    title: "Meditation",
    subtitle: "Everyday",
    icon: Flower2,
    color: "#ec4899",
    checkedDays: [0, 1, 2, 3],
  },
  {
    id: "h2",
    title: "Drink 10 glasses of water",
    subtitle: "Everyday",
    icon: Droplets,
    color: "#3b82f6",
    checkedDays: [0, 2],
  },
  {
    id: "h3",
    title: "Workout",
    subtitle: "4 times a week",
    icon: Dumbbell,
    color: "#22c55e",
    checkedDays: [0, 1, 3],
  },
];

const INITIAL_WIDGETS = [
  {
    id: "w1",
    type: "list",
    title: "Tasks",
    iconName: "tasks",
    items: [
      { id: "t1", title: "Buy groceries for the week", completed: false },
      { id: "t2", title: "Read 20 pages of Atomic Habits", completed: true },
    ],
  },
  {
    id: "w2",
    type: "list",
    title: "Tasks for tomorrow",
    iconName: "calendar",
    items: [],
  },
  {
    id: "w3",
    type: "note",
    title: "Notes",
    iconName: "note",
    content: "",
    placeholder: "Note to self",
  },
  {
    id: "w4",
    type: "note",
    title: "Gratitude Journal",
    iconName: "heart",
    content: "",
    placeholder: "Today I'm grateful for...",
  },
  {
    id: "w5",
    type: "note",
    title: "Failure Triggers",
    iconName: "alert",
    content: "",
    placeholder: "My failure triggers today...",
  },
  { id: "w6", type: "list", title: "Shopping list", iconName: "cart", items: [] },
  { id: "w7", type: "list", title: "Reading list", iconName: "book", items: [] },
];

// Tasks shape: { id, name, focus (minutes), break (minutes) }
// These are shared between the Options page (where they are configured)
// and the Focus page (where they are used).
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
// CONTEXT
// ==========================================

const AppContext = createContext(null);

export const useAppContext = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext must be used within AppProvider");
  return ctx;
};

export const AppProvider = ({ children }) => {
  // --- Habits ---
  const [habits, setHabits] = useState(INITIAL_HABITS);

  // --- Widgets / Tasks ---
  const [widgets, setWidgets] = useState(INITIAL_WIDGETS);

  // --- Focus Tasks (shared between Options & Focus pages) ---
  const [focusTasks, setFocusTasks] = useState(INITIAL_FOCUS_TASKS);

  // --- Focus Preferences (shared between Options & Focus pages) ---
  const [focusPreferences, setFocusPreferences] = useState(INITIAL_FOCUS_PREFERENCES);

  // --- Selected Background (shared between Background & Focus pages) ---
  const [selectedBackground, setSelectedBackground] = useState(null);
  // null = default dark; { id, url, title, author } = a chosen wallpaper

  // --- Active Timer state (for home screen widget etc.) ---
  const [activeTimer, setActiveTimer] = useState(null);
  // activeTimer shape: { taskName, totalSeconds, remainingSeconds, isRunning }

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

  return (
    <AppContext.Provider
      value={{
        // Habits
        habits,
        setHabits,
        // Widgets / Tasks
        widgets,
        setWidgets,
        // Focus Tasks
        focusTasks,
        setFocusTasks,
        // Focus Preferences
        focusPreferences,
        setFocusPreferences,
        // Background
        selectedBackground,
        setSelectedBackground,
        // Active Timer (for home widget)
        activeTimer,
        startTimer,
        updateTimerRemaining,
        updateTimerRunning,
        clearTimer,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export default AppContext;
