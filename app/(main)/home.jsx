import React, { useState, useMemo, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  LayoutAnimation,
  Platform,
  UIManager,
} from "react-native";
import {
  Check,
  Circle,
  ChevronLeft,
  ChevronRight,
  Flame,
  Target,
  ListChecks,
  Timer,
  Flower2,
  Settings,
} from "lucide-react-native";
import { useAppContext, getWeekKey } from "../../contexts/AppContext";
import { useRouter } from "expo-router";
import theme from "../../constants/theme";

// Enable LayoutAnimation on Android
if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ==========================================
// HELPERS
// ==========================================
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_SHORT = ["M", "T", "W", "T", "F", "S", "S"];
const MONTH_NAMES = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

const getWeekDays = (referenceDate) => {
  const d = new Date(referenceDate);
  const dayOfWeek = d.getDay();
  const monday = new Date(d);
  monday.setDate(d.getDate() - ((dayOfWeek + 6) % 7));
  const days = [];
  for (let i = 0; i < 7; i++) {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    days.push({
      dayName: DAY_NAMES[i],
      date: date.getDate(),
      month: date.getMonth(),
      year: date.getFullYear(),
      full: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
    });
  }
  return days;
};

const isSameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

// ==========================================
// STAT CARD
// ==========================================
const StatCard = ({ icon: Icon, iconColor, iconBg, label, value }) => (
  <View style={styles.statCard}>
    <View style={[styles.statIcon, { backgroundColor: iconBg }]}>
      <Icon size={18} color={iconColor} strokeWidth={2.5} />
    </View>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

// ==========================================
// MAIN COMPONENT
// ==========================================
export default function HomeScreen() {
  const { habits, setHabits, widgets, setWidgets, activeTimer } = useAppContext();
  const router = useRouter();

  const today = useMemo(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }, []);

  const [weekOffset, setWeekOffset] = useState(0);
  const referenceDate = useMemo(() => {
    const d = new Date(today);
    d.setDate(d.getDate() + weekOffset * 7);
    return d;
  }, [today, weekOffset]);

  const weekDays = useMemo(() => getWeekDays(referenceDate), [referenceDate]);
  const [selectedDate, setSelectedDate] = useState(today);

  const headerMonth = `${MONTH_NAMES[referenceDate.getMonth()]} ${referenceDate.getFullYear()}`;
  const selectedDayOfWeek = selectedDate.getDay();
  const dayIndex = selectedDayOfWeek === 0 ? 6 : selectedDayOfWeek - 1;  // 0=Mon..6=Sun
  const isToday = isSameDay(selectedDate, today);

  // Week key for the selected date's week (for reading habit data)
  const weekKey = useMemo(() => getWeekKey(selectedDate), [selectedDate]);

  // ── Derived data ──────────────────────────────────────────────────────────
  // Habits for selected day
  const habitsForDay = useMemo(() => {
    return habits.map((h) => ({
      ...h,
      isDone: h.checkedDays?.[weekKey]?.includes(dayIndex) ?? false,
    }));
  }, [habits, dayIndex, weekKey]);

  const habitsDone = habitsForDay.filter((h) => h.isDone).length;
  const habitsTotal = habitsForDay.length;

  // All tasks from list-type widgets
  const allTasks = useMemo(() => {
    const tasks = [];
    widgets.forEach((w) => {
      if (w.type === "list" && w.items?.length) {
        w.items.forEach((item) => {
          tasks.push({ ...item, widgetId: w.id, widgetTitle: w.title });
        });
      }
    });
    return tasks;
  }, [widgets]);

  const tasksDone = allTasks.filter((t) => t.completed).length;
  const tasksPending = allTasks.length - tasksDone;

  // Weekly habit completion for bar chart
  const weeklyBars = useMemo(() => {
    const COLORS = [theme.colors.accentBg, theme.colors.warningBg, theme.colors.warningBg, theme.colors.primaryBg, theme.colors.primaryBg, theme.colors.successBg, theme.colors.primaryBg];
    const FILLS  = [theme.colors.accent, theme.colors.warning, theme.colors.warning, theme.colors.primary, theme.colors.secondary, theme.colors.success, theme.colors.primary];
    return DAY_SHORT.map((label, i) => {
      const total = habits.length || 1;
      const done = habits.filter((h) => h.checkedDays?.[weekKey]?.includes(i)).length;
      const pct = Math.round((done / total) * 100);
      return { label, pct, bg: COLORS[i], fill: FILLS[i] };
    });
  }, [habits, weekKey]);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleSelectDate = (dayObj) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSelectedDate(dayObj.full);
  };

  const toggleHabitDay = useCallback(
    (habitId) => {
      if (!isToday) return; // Only allow toggling on today
      const wk = getWeekKey(); // current week key
      setHabits((prev) =>
        prev.map((h) => {
          if (h.id !== habitId) return h;
          const weekDays = h.checkedDays?.[wk] ?? [];
          const next = weekDays.includes(dayIndex)
            ? weekDays.filter((d) => d !== dayIndex)
            : [...weekDays, dayIndex];
          return { ...h, checkedDays: { ...h.checkedDays, [wk]: next } };
        })
      );
    },
    [dayIndex, setHabits, isToday]
  );

  const toggleTask = useCallback(
    (taskId, widgetId) => {
      setWidgets((prev) =>
        prev.map((w) => {
          if (w.id !== widgetId) return w;
          return {
            ...w,
            items: w.items.map((item) =>
              item.id === taskId ? { ...item, completed: !item.completed } : item
            ),
          };
        })
      );
    },
    [setWidgets]
  );

  // ==========================================
  // RENDER
  // ==========================================
  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      {/* ── HEADER ── */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>
            {isToday ? "Today" : `${MONTH_NAMES[selectedDate.getMonth()]} ${selectedDate.getDate()}`}
          </Text>
          <Text style={styles.headerSub}>{headerMonth}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          {activeTimer && (
            <View style={styles.timerPill}>
              <Timer size={14} color={theme.colors.textInverse} strokeWidth={2.5} />
              <Text style={styles.timerPillText}>
                {Math.floor(activeTimer.remainingSeconds / 60)}:{String(activeTimer.remainingSeconds % 60).padStart(2, "0")}
              </Text>
            </View>
          )}
          <TouchableOpacity
            onPress={() => router.push("/settings")}
            style={styles.settingsBtn}
            hitSlop={10}
          >
            <Settings size={20} color={theme.colors.textSecondary} strokeWidth={2} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>

        {/* ── CALENDAR STRIP ── */}
        <View style={styles.calendarRow}>
          <TouchableOpacity onPress={() => setWeekOffset((w) => w - 1)} style={styles.chevronBtn} hitSlop={12}>
            <ChevronLeft size={18} color={theme.colors.textSecondary} />
          </TouchableOpacity>
          <View style={styles.calendarContainer}>
            {weekDays.map((dayObj) => {
              const isSelected = isSameDay(dayObj.full, selectedDate);
              const isTodayDay = isSameDay(dayObj.full, today);
              return (
                <TouchableOpacity
                  key={`${dayObj.year}-${dayObj.month}-${dayObj.date}`}
                  style={[styles.dayColumn, isSelected && styles.dayColumnActive]}
                  onPress={() => handleSelectDate(dayObj)}
                >
                  <Text style={[styles.dayName, isSelected && styles.dayNameActive]}>
                    {dayObj.dayName}
                  </Text>
                  <Text
                    style={[
                      styles.dayNumber,
                      isSelected && styles.dayNumberActive,
                      isTodayDay && !isSelected && styles.dayNumberToday,
                    ]}
                  >
                    {dayObj.date}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TouchableOpacity onPress={() => setWeekOffset((w) => w + 1)} style={styles.chevronBtn} hitSlop={12}>
            <ChevronRight size={18} color={theme.colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* ── QUICK STATS ── */}
        <View style={styles.statsRow}>
          <StatCard
            icon={Target}
            iconColor={theme.colors.accent}
            iconBg={theme.colors.accentBg}
            label="Habits"
            value={`${habitsDone}/${habitsTotal}`}
          />
          <StatCard
            icon={ListChecks}
            iconColor={theme.colors.primary}
            iconBg={theme.colors.primaryBg}
            label="Tasks"
            value={`${tasksDone}/${allTasks.length}`}
          />
          <StatCard
            icon={Flame}
            iconColor={theme.colors.warning}
            iconBg={theme.colors.warningBg}
            label="Rate"
            value={habitsTotal ? `${Math.round((habitsDone / habitsTotal) * 100)}%` : "–"}
          />
        </View>

        {/* ── HABITS SECTION ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Habits</Text>
          {habitsForDay.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No habits yet</Text>
              <Text style={styles.emptyHint}>Add some in the Habits tab</Text>
            </View>
          ) : (
            habitsForDay.map((habit) => {
              const Icon = habit.icon || Flower2;
              return (
                <TouchableOpacity
                  key={habit.id}
                  style={[styles.habitRow, !isToday && styles.habitRowDisabled]}
                  activeOpacity={isToday ? 0.7 : 1}
                  onPress={isToday ? () => toggleHabitDay(habit.id) : undefined}
                  disabled={!isToday}
                >
                  <View style={[styles.habitIcon, { backgroundColor: habit.color + "18" }]}>
                    <Icon size={18} color={habit.color} strokeWidth={2} />
                  </View>
                  <View style={styles.habitInfo}>
                    <Text
                      style={[styles.habitTitle, habit.isDone && styles.habitTitleDone]}
                      numberOfLines={1}
                    >
                      {habit.title}
                    </Text>
                    <Text style={styles.habitSub}>{habit.subtitle ?? "Everyday"}</Text>
                  </View>
                  <View style={[styles.habitCheck, habit.isDone && { backgroundColor: habit.color }]}>
                    {habit.isDone ? (
                      <Check size={14} color={theme.colors.textInverse} strokeWidth={3} />
                    ) : (
                      <Circle size={14} color={theme.colors.border} strokeWidth={2} />
                    )}
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>

        {/* ── TASKS SECTION ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Tasks{tasksPending > 0 ? ` · ${tasksPending} pending` : ""}
          </Text>
          {allTasks.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No tasks</Text>
              <Text style={styles.emptyHint}>Add tasks in your Home widgets</Text>
            </View>
          ) : (
            allTasks.map((task) => (
              <TouchableOpacity
                key={`${task.widgetId}-${task.id}`}
                style={styles.taskRow}
                activeOpacity={0.7}
                onPress={() => toggleTask(task.id, task.widgetId)}
              >
                <View
                  style={[
                    styles.taskCheck,
                    task.completed && styles.taskCheckDone,
                  ]}
                >
                  {task.completed && <Check size={12} color={theme.colors.textInverse} strokeWidth={3} />}
                </View>
                <View style={styles.taskInfo}>
                  <Text
                    style={[styles.taskTitle, task.completed && styles.taskTitleDone]}
                    numberOfLines={2}
                  >
                    {task.title}
                  </Text>
                  <Text style={styles.taskSource}>{task.widgetTitle}</Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>

        {/* ── WEEKLY ACTIVITY BAR ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Weekly Activity</Text>
          <View style={styles.barCard}>
            {weeklyBars.map((bar, i) => (
              <View key={i} style={styles.barCol}>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        height: `${Math.max(bar.pct, 4)}%`,
                        backgroundColor: bar.fill,
                      },
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.barLabel,
                    i === dayIndex && styles.barLabelActive,
                  ]}
                >
                  {bar.label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

// ==========================================
// STYLES
// ==========================================
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },

  // Header
  header: {
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 40) + 12 : 56,
    paddingHorizontal: 24,
    paddingBottom: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerTitle: { fontSize: 28, fontWeight: "bold", color: theme.colors.textPrimary },
  headerSub: { fontSize: 14, color: theme.colors.textSecondary, fontWeight: "600", marginTop: 2 },
  settingsBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
  timerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  timerPillText: { fontSize: 14, fontWeight: "700", color: theme.colors.textInverse },

  // Calendar
  calendarRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    marginBottom: 20,
  },
  chevronBtn: { padding: 8 },
  calendarContainer: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  dayColumn: {
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 16,
    minWidth: 42,
  },
  dayColumnActive: { backgroundColor: theme.colors.primary },
  dayName: { fontSize: 11, color: theme.colors.textSecondary, fontWeight: "600", marginBottom: 6 },
  dayNameActive: { color: theme.colors.textInverse },
  dayNumber: { fontSize: 16, fontWeight: "700", color: theme.colors.textPrimary },
  dayNumberActive: { color: theme.colors.textInverse },
  dayNumberToday: { color: theme.colors.accent },

  // Stats row
  statsRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: 18,
    padding: 14,
    alignItems: "center",
    gap: 6,
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  statValue: { fontSize: 20, fontWeight: "800", color: theme.colors.textPrimary },
  statLabel: { fontSize: 11, fontWeight: "600", color: theme.colors.textSecondary, letterSpacing: 0.3 },

  // Sections
  section: { paddingHorizontal: 20, marginBottom: 24 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    marginBottom: 12,
    letterSpacing: -0.3,
  },

  // Empty
  emptyCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 28,
    alignItems: "center",
  },
  emptyText: { fontSize: 15, fontWeight: "600", color: theme.colors.textSecondary },
  emptyHint: { fontSize: 13, color: theme.colors.textSecondary, marginTop: 4 },

  // Habits
  habitRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  habitRowDisabled: {
    opacity: 0.55,
  },
  habitIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  habitInfo: { flex: 1 },
  habitTitle: { fontSize: 15, fontWeight: "600", color: theme.colors.textPrimary },
  habitTitleDone: { textDecorationLine: "line-through", color: theme.colors.textSecondary },
  habitSub: { fontSize: 12, color: theme.colors.textSecondary, fontWeight: "500", marginTop: 2 },
  habitCheck: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: theme.colors.border,
    justifyContent: "center",
    alignItems: "center",
  },

  // Tasks
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  taskCheck: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: theme.colors.border,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  taskCheckDone: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  taskInfo: { flex: 1 },
  taskTitle: { fontSize: 14, fontWeight: "600", color: theme.colors.textPrimary },
  taskTitleDone: { textDecorationLine: "line-through", color: theme.colors.textSecondary },
  taskSource: { fontSize: 11, color: theme.colors.textSecondary, fontWeight: "500", marginTop: 2 },

  // Bar chart
  barCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    backgroundColor: theme.colors.surface,
    borderRadius: 18,
    padding: 20,
  },
  barCol: { alignItems: "center", flex: 1 },
  barTrack: {
    width: 22,
    height: 90,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 11,
    justifyContent: "flex-end",
    overflow: "hidden",
    marginBottom: 8,
  },
  barFill: { width: "100%", borderRadius: 11 },
  barLabel: { fontSize: 12, fontWeight: "600", color: theme.colors.textSecondary },
  barLabelActive: { color: theme.colors.textPrimary, fontWeight: "700" },
});
