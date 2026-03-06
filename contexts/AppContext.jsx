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

const INITIAL_FOCUS_TASKS = [
  { id: "1", name: "Study", time: 25 * 60 },
  { id: "2", name: "Read", time: 20 * 60 },
  { id: "3", name: "Work", time: 50 * 60 },
  { id: "4", name: "Exercise", time: 15 * 60 },
  { id: "5", name: "Meditate", time: 10 * 60 },
  { id: "6", name: "Custom", time: 30 * 60 },
];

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

  // --- Focus Timer ---
  const [focusTasks] = useState(INITIAL_FOCUS_TASKS);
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
        // Focus Timer
        focusTasks,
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
