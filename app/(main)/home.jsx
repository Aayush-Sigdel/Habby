import React, { useCallback, useMemo } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Platform,
  LayoutAnimation,
  UIManager,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import ScreenWrapper from "../../components/Common/ScreenWrapper";
import {
  Check,
  ChevronRight,
  Calendar as CalendarIcon,
  List,
  FileText,
  Flower2,
  Activity,
  Heart,
  Star,
  Target,
  Zap,
  Coffee,
  Dumbbell,
  BookOpen,
  Music,
  Camera,
  ShoppingCart,
  Inbox,
  AlertTriangle,
  ClipboardList,
  Moon,
  Sun,
  Briefcase,
  Wallet,
  Plus,
  Settings,
  Timer,
  CheckSquare,
  BarChart2,
  LayoutGrid,
  Bell,
  Clock,
  Flame,
  Coins,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { GuidePopup } from "../../components/Common/GuidePopup";
import { getWeekKey, useAppContext } from "../../contexts/AppContext";
import { useAuth } from "../../contexts/AuthContext";
import theme from "../../constants/theme";
import { haptics } from "../../utils/haptics";

const HABIT_ICONS = {
  flower: Flower2,
  activity: Activity,
  heart: Heart,
  star: Star,
  target: Target,
  zap: Zap,
  coffee: Coffee,
  dumbbell: Dumbbell,
  book: BookOpen,
  music: Music,
  camera: Camera,
};

const WIDGET_ICONS = {
  list: List,
  note: FileText,
  calendar: CalendarIcon,
  heart: Heart,
  cart: ShoppingCart,
  book: BookOpen,
  star: Star,
  inbox: Inbox,
  alert: AlertTriangle,
  tasks: ClipboardList,
  activity: Activity,
  coffee: Coffee,
  target: Target,
  zap: Zap,
  moon: Moon,
  sun: Sun,
  dumbbell: Dumbbell,
  briefcase: Briefcase,
  music: Music,
  wallet: Wallet,
  camera: Camera,
};

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const startOfDay = (value) => {
  const date = new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
};

const getDayIndex = (date) => {
  const d = new Date(date);
  const day = d.getDay();
  return day === 0 ? 6 : day - 1;
};

const getCounterCountForDate = (habit, date) => {
  const weekKey = getWeekKey(date);
  const dayIndex = getDayIndex(date);
  return habit.counters?.[weekKey]?.[dayIndex] || 0;
};

const isHabitCompleteOnDate = (habit, date) => {
  const weekKey = getWeekKey(date);
  const dayIndex = getDayIndex(date);
  if (habit.checkedDays?.[weekKey]?.includes(dayIndex)) return true;
  if ((habit.habitType || "check") === "counter") {
    return getCounterCountForDate(habit, date) >= (habit.counterTarget || 1);
  }
  return false;
};

const calculateDailyStreak = (habits, today) => {
  if (!habits.length) return 0;
  let streak = 0;
  const cursor = startOfDay(today);
  while (habits.every((habit) => isHabitCompleteOnDate(habit, cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
};

const CalendarDay = React.memo(
  ({ date, isSelected, isToday, onSelect, habits }) => {
    if (!date) return <View style={styles.calendarDayEmpty} />;
    const dayName = date
      .toLocaleDateString("en-US", { weekday: "short" })
      .toUpperCase();
    const dayDate = date.getDate();
    const isCompleted =
      habits.length > 0 && habits.every((h) => isHabitCompleteOnDate(h, date));
    const hasProgress = habits.some((h) => isHabitCompleteOnDate(h, date));
    const isFuture = date > startOfDay(new Date());

    return (
      <TouchableOpacity
        onPress={() => !isFuture && onSelect(date)}
        disabled={isFuture}
        style={[
          styles.calendarDay,
          isSelected && styles.calendarDaySelected,
          isToday && !isSelected && styles.calendarDayToday,
          isFuture && styles.calendarDayDisabled,
        ]}
        activeOpacity={0.8}
      >
        <Text
          style={[
            styles.calendarDayName,
            isSelected && styles.calendarDayTextActive,
            isFuture && styles.textDisabled,
          ]}
        >
          {dayName}
        </Text>
        <View
          style={[
            styles.calendarDayCircle,
            isSelected
              ? styles.circleSelected
              : isCompleted
                ? styles.circleCompleted
                : hasProgress
                  ? styles.circleProgress
                  : styles.circleEmpty,
            isFuture && styles.circleDisabled,
          ]}
        >
          <Text
            style={[
              styles.calendarDayDate,
              isSelected && styles.calendarDayTextActive,
              isFuture && styles.textDisabled,
            ]}
          >
            {dayDate}
          </Text>
        </View>
      </TouchableOpacity>
    );
  },
);

const CalendarStrip = ({ today, selectedDate, onDateSelect, habits }) => {
  const router = useRouter();
  const stripDays = useMemo(() => {
    const days = [];
    for (let i = -3; i <= 3; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      days.push(d);
    }
    return days;
  }, [today]);

  return (
    <View style={styles.calendarCard}>
      <TouchableOpacity
        onPress={() => router.push("/calendar")}
        style={styles.calendarHeader}
        activeOpacity={0.7}
      >
        <View style={styles.calendarTitleGroup}>
          <CalendarIcon
            size={16}
            color={theme.colors.textPrimary}
            strokeWidth={3}
          />
          <Text style={styles.calendarMonth}>
            {selectedDate
              .toLocaleDateString("en-US", { month: "long", year: "numeric" })
              .toUpperCase()}
          </Text>
        </View>
        <ChevronRight
          size={18}
          color={theme.colors.textPrimary}
          strokeWidth={3}
        />
      </TouchableOpacity>

      <View style={styles.calendarStrip}>
        {stripDays.map((date, i) => (
          <CalendarDay
            key={i}
            date={date}
            isSelected={date.toDateString() === selectedDate.toDateString()}
            isToday={date.toDateString() === today.toDateString()}
            onSelect={onDateSelect}
            habits={habits}
          />
        ))}
      </View>
    </View>
  );
};

const HabitTimelineCard = React.memo(({ habit, today, isLast, onAction }) => {
  const isDone = isHabitCompleteOnDate(habit, today);
  const habitType = habit.habitType || "check";
  const Icon = HABIT_ICONS[habit.iconName] || Flower2;

  // Calculate streak for this specific habit
  const streak = useMemo(() => {
    let s = 0;
    const cursor = new Date(today);
    while (isHabitCompleteOnDate(habit, cursor)) {
      s++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return s;
  }, [habit, today]);

  const weekKey = getWeekKey(today);
  const dayIndex = getDayIndex(today);
  const currentCount = habit.counters?.[weekKey]?.[dayIndex] || 0;
  const targetCount = habit.counterTarget || 1;

  return (
    <View style={styles.timelineRow}>
      <View style={styles.timelineIndicator}>
        <View
          style={[styles.timelineCheck, isDone && styles.timelineCheckDone]}
        >
          {isDone && (
            <Check size={14} color={theme.colors.surface} strokeWidth={5} />
          )}
        </View>
        {!isLast && <View style={styles.timelineLine} />}
      </View>

      <View
        style={[
          styles.habitCardBrutalist,
          isDone && styles.habitCardBrutalistDone,
        ]}
      >
        <View
          style={[
            styles.habitIconBox,
            {
              backgroundColor: isDone
                ? theme.colors.surfaceMuted
                : habit.color || theme.colors.primary,
            },
          ]}
        >
          <Icon
            size={20}
            color={isDone ? theme.colors.textSecondary : theme.colors.surface}
            strokeWidth={2.5}
          />
        </View>

        <View style={styles.habitInfo}>
          <Text style={[styles.habitTitle, isDone && styles.habitTitleDone]}>
            {habit.title.toUpperCase()}
          </Text>
          <View style={styles.habitMeta}>
            <View style={styles.streakBadge}>
              <Flame size={10} color={theme.colors.accent} strokeWidth={3} />
              <Text style={styles.streakText}>{streak}D</Text>
            </View>
            <Text style={styles.habitTypeLabelText}>
              {habitType === "timer"
                ? "TIMER"
                : habitType === "counter"
                  ? `${currentCount}/${targetCount} ${habit.counterUnit || "UNITS"}`
                  : "DAILY"}
            </Text>
          </View>
        </View>

        {habitType === "counter" ? (
          <View style={styles.counterActions}>
            <TouchableOpacity
              onPress={() => onAction(habit, "decrement")}
              style={styles.counterBtnMini}
            >
              <Text style={styles.counterBtnText}>-</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => onAction(habit, "increment")}
              style={[styles.counterBtnMini, styles.counterBtnPrimary]}
            >
              <Text style={styles.counterBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            onPress={() => onAction(habit)}
            style={[
              styles.actionBtnCircle,
              isDone && styles.actionBtnCircleDone,
            ]}
          >
            {isDone ? (
              <Check
                size={16}
                color={theme.colors.textSecondary}
                strokeWidth={4}
              />
            ) : (
              <ChevronRight
                size={18}
                color={theme.colors.textPrimary}
                strokeWidth={3}
              />
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
});

export default function HomeScreen() {
  const {
    habits,
    setHabits,
    widgets,
    setWidgets,
    homePreferences,
    activeTimer,
    getDailyFocusTime,
    points,
  } = useAppContext();
  const { user } = useAuth();
  const router = useRouter();
  const today = startOfDay(new Date());
  const [selectedDate, setSelectedDate] = React.useState(today);
  const todayKey = getWeekKey(selectedDate);
  const todayIndex = getDayIndex(selectedDate);

  const greeting = useMemo(() => {
    const hours = new Date().getHours();
    if (hours < 12) return "MORNING";
    if (hours < 18) return "AFTERNOON";
    return "EVENING";
  }, []);

  const userName = (user?.email?.split("@")[0] || "CHAMPION").toUpperCase();
  const dailyFocusTime = useMemo(
    () => getDailyFocusTime(selectedDate),
    [getDailyFocusTime, selectedDate],
  );

  const pinnedWidgetIds = useMemo(
    () =>
      Array.isArray(homePreferences?.pinnedWidgetIds)
        ? homePreferences.pinnedWidgetIds
        : [],
    [homePreferences],
  );

  const pinnedWidgets = useMemo(
    () =>
      widgets.filter(
        (w) => w.type === "list" && pinnedWidgetIds.includes(w.id),
      ),
    [widgets, pinnedWidgetIds],
  );

  const completedHabitsCount = useMemo(
    () => habits.filter((h) => isHabitCompleteOnDate(h, selectedDate)).length,
    [habits, selectedDate],
  );
  const dailyStreak = useMemo(
    () => calculateDailyStreak(habits, today),
    [habits, today],
  );
  const productivityScore = useMemo(
    () =>
      habits.length === 0
        ? 0
        : Math.min(
            Math.round((completedHabitsCount / habits.length) * 100),
            100,
          ),
    [completedHabitsCount, habits],
  );

  const handleHabitAction = useCallback(
    (habit, type = "increment") => {
      const habitType = habit.habitType || "check";
      if (habitType === "timer") {
        router.push(
          `/(main)/focus?habitId=${habit.id}&targetMinutes=${(habit.timerHours || 0) * 60 + (habit.timerMinutes || 25)}&habitTitle=${encodeURIComponent(habit.title)}`,
        );
        return;
      }
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      if (habitType === "counter") {
        setHabits((prev) =>
          prev.map((h) => {
            if (h.id !== habit.id) return h;
            const target = h.counterTarget || 1;
            const current = h.counters?.[todayKey]?.[todayIndex] || 0;
            const nextCount =
              type === "increment"
                ? Math.min(target, current + 1)
                : Math.max(0, current - 1);
            const checkedDays = h.checkedDays?.[todayKey] || [];

            let nextCheckedDays = checkedDays;
            if (nextCount >= target && !checkedDays.includes(todayIndex)) {
              nextCheckedDays = [...checkedDays, todayIndex];
            } else if (nextCount < target && checkedDays.includes(todayIndex)) {
              nextCheckedDays = checkedDays.filter((d) => d !== todayIndex);
            }

            return {
              ...h,
              counters: {
                ...h.counters,
                [todayKey]: {
                  ...(h.counters?.[todayKey] || {}),
                  [todayIndex]: nextCount,
                },
              },
              checkedDays: { ...h.checkedDays, [todayKey]: nextCheckedDays },
            };
          }),
        );
        haptics.selection();
      } else {
        haptics.success();
        setHabits((prev) =>
          prev.map((h) => {
            if (h.id !== habit.id) return h;
            const checkedDays = h.checkedDays?.[todayKey] || [];
            return {
              ...h,
              checkedDays: {
                ...h.checkedDays,
                [todayKey]: [...checkedDays, todayIndex],
              },
            };
          }),
        );
      }
    },
    [router, setHabits, todayIndex, todayKey],
  );

  const handleToggleTask = useCallback(
    (widgetId, taskId) => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setWidgets((prev) =>
        prev.map((w) => {
          if (w.id !== widgetId) return w;
          return {
            ...w,
            items: (w.items || []).map((t) =>
              t.id === taskId ? { ...t, completed: !t.completed } : t,
            ),
          };
        }),
      );
      haptics.soft();
    },
    [setWidgets],
  );

  const sortedHabits = useMemo(
    () =>
      [...habits].sort((a, b) => {
        const aDone = isHabitCompleteOnDate(a, selectedDate);
        const bDone = isHabitCompleteOnDate(b, selectedDate);
        return aDone === bDone ? 0 : aDone ? 1 : -1;
      }),
    [habits, selectedDate],
  );

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={theme.colors.background}
      />
      <ScreenWrapper>
        {/* First Time usage guide */}
        <GuidePopup 
          guideKey="home_welcome"
          title="Welcome to Flow"
          description="Track your daily progress here. Complete habits and tasks to earn Flow Points and build your streak!"
          bottom={100}
        />
        
        <View style={styles.headerStyle}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerTitleBold}>TODAY</Text>
            <View style={styles.headerPill}>
              <Text style={styles.headerPillText}>
                {today
                  .toLocaleDateString("en-US", {
                    day: "numeric",
                    month: "short",
                  })
                  .toUpperCase()}
              </Text>
            </View>
          </View>
          <View style={styles.headerRight}>
            <View style={styles.pointsPill}>
              <Coins
                size={14}
                color={theme.colors.textPrimary}
                strokeWidth={3}
              />
              <Text style={styles.pointsText}>{points}</Text>
            </View>
            <TouchableOpacity
              onPress={() => router.push("/settings")}
              style={styles.headerBtn}
            >
              <Settings
                size={20}
                color={theme.colors.textPrimary}
                strokeWidth={3}
              />
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.headerDivider} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <CalendarStrip
            today={today}
            selectedDate={selectedDate}
            onDateSelect={setSelectedDate}
            habits={habits}
          />

          {activeTimer && (
            <Animated.View entering={FadeInDown} style={styles.activeTimerCard}>
              <View style={styles.activeTimerHeader}>
                <View style={styles.timerIconBox}>
                  <Timer size={20} color={theme.colors.textPrimary} strokeWidth={3} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.activeTimerTitle}>MISSION IN PROGRESS</Text>
                  <Text style={styles.activeTimerTask} numberOfLines={1}>{activeTimer.taskName.toUpperCase()}</Text>
                </View>
                <TouchableOpacity onPress={() => router.push("/focus")} style={styles.timerJumpBtn}>
                  <ChevronRight size={20} color={theme.colors.textPrimary} strokeWidth={3} />
                </TouchableOpacity>
              </View>
              
              <View style={styles.timerProgressContainer}>
                <View style={styles.timerProgressBar}>
                  <View 
                    style={[
                      styles.timerProgressFill, 
                      { width: `${(activeTimer.remainingSeconds / activeTimer.totalSeconds) * 100}%` }
                    ]} 
                  />
                </View>
                <Text style={styles.timerCountdown}>
                  {Math.floor(activeTimer.remainingSeconds / 60)}:{String(activeTimer.remainingSeconds % 60).padStart(2, '0')}
                </Text>
              </View>
            </Animated.View>
          )}

          {/* Combined Score & Stats Row */}
          <View style={styles.quickStatsRow}>
            <View style={styles.statChip}>
              <BarChart2
                size={16}
                color={theme.colors.primary}
                strokeWidth={3}
              />
              <Text style={styles.statChipText}>
                {productivityScore}% SCORE
              </Text>
            </View>
            <View style={styles.statChip}>
              <Flame size={16} color={theme.colors.accent} strokeWidth={3} />
              <Text style={styles.statChipText}>{dailyStreak}D STREAK</Text>
            </View>
            <View style={styles.statChip}>
              <Clock
                size={16}
                color={theme.colors.textPrimary}
                strokeWidth={3}
              />
              <Text style={styles.statChipText}>
                {Math.floor(dailyFocusTime / 60)}M FOCUS
              </Text>
            </View>
          </View>

          {/* Routine Section */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>DAILY ROUTINE</Text>
            <TouchableOpacity onPress={() => router.push("/(main)/habits")}>
              <Text style={styles.actionText}>EDIT ALL</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.timelineList}>
            {sortedHabits.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>NO HABITS DEPLOYED.</Text>
              </View>
            ) : (
              sortedHabits.map((habit, index) => (
                <HabitTimelineCard
                  key={habit.id}
                  habit={habit}
                  today={selectedDate}
                  isLast={index === sortedHabits.length - 1}
                  onAction={() => handleHabitAction(habit)}
                />
              ))
            )}
          </View>

          {/* Pinned Tasks Section - RESTORED & IMPROVED */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>PINNED TASKS</Text>
            <TouchableOpacity onPress={() => router.push("/(main)/tasks")}>
              <Text style={styles.actionText}>VIEW LISTS</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.tasksWrapper}>
            {pinnedWidgets.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  PIN A LIST FROM SETTINGS TO TRACK IT HERE.
                </Text>
              </View>
            ) : (
              pinnedWidgets.map((widget) => {
                const pending = (widget.items || []).filter(
                  (t) => !t.completed,
                );
                const WidgetIcon = WIDGET_ICONS[widget.iconName] || LayoutGrid;
                return (
                  <View key={widget.id} style={styles.miniTaskWidget}>
                    <View style={styles.miniTaskHeader}>
                      <View
                        style={[
                          styles.miniTaskIconBox,
                          { backgroundColor: theme.colors.primaryBg },
                        ]}
                      >
                        <WidgetIcon
                          size={14}
                          color={theme.colors.textPrimary}
                          strokeWidth={3}
                        />
                      </View>
                      <Text style={styles.miniTaskTitle}>
                        {widget.title.toUpperCase()}
                      </Text>
                      <View style={styles.taskCountBadge}>
                        <Text style={styles.taskCountText}>
                          {pending.length}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.miniTaskList}>
                      {pending.slice(0, 3).map((task) => (
                        <TouchableOpacity
                          key={task.id}
                          style={styles.miniTaskRow}
                          onPress={() => handleToggleTask(widget.id, task.id)}
                        >
                          <View style={styles.miniTaskCheck} />
                          <Text style={styles.miniTaskText} numberOfLines={1}>
                            {task.title.toUpperCase()}
                          </Text>
                        </TouchableOpacity>
                      ))}
                      {pending.length > 3 && (
                        <Text style={styles.moreTasksLabel}>
                          + {pending.length - 3} MORE TASKS
                        </Text>
                      )}
                      {pending.length === 0 && (
                        <Text style={styles.allDoneText}>
                          ALL TASKS SECURED.
                        </Text>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </View>

          <View style={styles.footerSpacer} />
        </ScrollView>
      </ScreenWrapper>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  scrollContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 100 },

  mainHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  greetingText: {
    fontSize: 22,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  subGreetingText: {
    fontSize: 10,
    fontWeight: "800",
    color: theme.colors.textSecondary,
    letterSpacing: 1.5,
    marginTop: 4,
  },
  settingsBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 5,
  },

  calendarCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderRadius: 24,
    padding: 16,
    borderBottomWidth: 7,
    marginBottom: 24,
  },
  calendarHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  calendarTitleGroup: { flexDirection: "row", alignItems: "center", gap: 8 },
  calendarMonth: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  calendarYear: {
    fontSize: 14,
    fontWeight: "800",
    color: theme.colors.textSecondary,
    opacity: 0.6,
  },
  calendarIconBtn: { padding: 4 },
  calendarStrip: { flexDirection: "row", justifyContent: "space-between" },
  calendarDay: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    gap: 6,
    borderRadius: 12,
  },
  calendarDaySelected: { backgroundColor: theme.colors.textPrimary },
  calendarDayToday: {
    borderWidth: 2,
    borderColor: theme.colors.primary,
    borderStyle: "dashed",
  },
  calendarDayName: {
    fontSize: 9,
    fontWeight: "900",
    color: theme.colors.textSecondary,
  },
  calendarDayDate: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
  },
  calendarDayTextActive: { color: theme.colors.surface },
  calendarDayDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
  dotEmpty: { borderColor: "transparent" },
  dotProgress: {
    borderColor: theme.colors.accent,
    backgroundColor: "rgba(252, 81, 133, 0.1)",
  },
  dotCompleted: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primary,
  },
  calendarDayEmpty: { flex: 1 },

  activeTimerCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderRadius: 20,
    padding: 16,
    borderBottomWidth: 6,
    marginBottom: 24,
  },
  activeTimerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  timerIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: theme.colors.primaryBg,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeTimerTitle: {
    fontSize: 10,
    fontWeight: '900',
    color: theme.colors.primary,
    letterSpacing: 1,
  },
  activeTimerTask: {
    fontSize: 16,
    fontWeight: '900',
    color: theme.colors.textPrimary,
  },
  timerJumpBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
  },
  timerProgressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  timerProgressBar: {
    flex: 1,
    height: 12,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
    overflow: 'hidden',
  },
  timerProgressFill: {
    height: '100%',
    backgroundColor: theme.colors.accent,
    borderRadius: 4,
  },
  timerCountdown: {
    fontSize: 14,
    fontWeight: '900',
    color: theme.colors.textPrimary,
    fontVariant: ['tabular-nums'],
    minWidth: 45,
  },

  quickStatsRow: { flexDirection: "row", gap: 10, marginBottom: 24 },
  statChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 14,
    borderBottomWidth: 4,
  },
  statChipText: {
    fontSize: 9,
    fontWeight: "900",
    color: theme.colors.textPrimary,
  },

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  actionText: {
    fontSize: 10,
    fontWeight: "800",
    color: theme.colors.textSecondary,
  },

  timelineList: { paddingLeft: 8, marginBottom: 24 },
  timelineRow: { flexDirection: "row", minHeight: 80 },
  timelineIndicator: { width: 30, alignItems: "center" },
  timelineCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    backgroundColor: theme.colors.surface,
    zIndex: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  timelineCheckDone: { backgroundColor: "#FF8A5C" },
  checkCirclePlaceholder: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    backgroundColor: theme.colors.surface,
  },
  timelineLine: {
    position: "absolute",
    top: 24,
    bottom: 0,
    width: 2,
    backgroundColor: theme.colors.textPrimary,
    borderStyle: "dashed",
    opacity: 0.2,
  },

  habitCardBrutalist: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    marginLeft: 12,
    marginBottom: 12,
    borderRadius: 18,
    padding: 14,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
  },
  habitCardBrutalistDone: {
    opacity: 0.7,
    backgroundColor: theme.colors.surfaceMuted,
    borderBottomWidth: 2,
    transform: [{ translateY: 2 }],
  },
  habitIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
  },
  habitInfo: { flex: 1 },
  habitTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -0.3,
  },
  habitTitleDone: {
    textDecorationLine: "line-through",
    color: theme.colors.textSecondary,
  },
  habitMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  streakBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(252, 81, 133, 0.1)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  streakText: { fontSize: 8, fontWeight: "900", color: theme.colors.accent },
  habitType: {
    fontSize: 8,
    fontWeight: "800",
    color: theme.colors.textSecondary,
  },

  tasksWrapper: { gap: 14, marginBottom: 30 },
  miniTaskWidget: {
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderRadius: 20,
    padding: 16,
    borderBottomWidth: 6,
  },
  miniTaskHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  miniTaskIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  miniTaskTitle: {
    fontSize: 13,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    flex: 1,
    letterSpacing: 0.2,
  },
  taskCountBadge: {
    backgroundColor: theme.colors.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
  },
  taskCountText: { fontSize: 10, fontWeight: "900" },
  miniTaskList: { paddingLeft: 2 },
  miniTaskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1.5,
    borderTopColor: theme.colors.surfaceMuted,
  },
  miniTaskCheck: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    backgroundColor: theme.colors.primaryBg,
  },
  miniTaskText: {
    fontSize: 12,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    flex: 1,
  },
  moreTasksLabel: {
    fontSize: 9,
    fontWeight: "900",
    color: theme.colors.textSecondary,
    marginTop: 8,
    textAlign: "center",
    letterSpacing: 0.5,
  },
  allDoneText: {
    fontSize: 11,
    fontWeight: "800",
    color: theme.colors.textSecondary,
    textAlign: "center",
    paddingVertical: 10,
    opacity: 0.6,
  },

  insightsSection: { marginBottom: 20 },
  insightsCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderRadius: 24,
    padding: 20,
    borderBottomWidth: 6,
  },
  barChartRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    height: 100,
    marginBottom: 20,
  },
  barCol: { alignItems: "center", width: "20%" },
  barTrack: {
    height: 80,
    width: 20,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  barFill: { width: "100%", borderRadius: 8 },
  barLabel: {
    fontSize: 8,
    fontWeight: "900",
    color: theme.colors.textSecondary,
    marginTop: 6,
  },
  statsRow: {
    flexDirection: "row",
    borderTopWidth: 1.5,
    borderColor: theme.colors.surfaceMuted,
    paddingTop: 16,
  },
  statBox: { flex: 1, alignItems: "center" },
  statLabel: {
    fontSize: 8,
    fontWeight: "800",
    color: theme.colors.textSecondary,
  },
  statValue: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
  },

  emptyCard: {
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderStyle: "dashed",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontSize: 11,
    fontWeight: "800",
    color: theme.colors.textSecondary,
    textAlign: "center",
    letterSpacing: 0.5,
  },
  footerSpacer: { height: 60 },

  /* Header Styles */
  headerStyle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    paddingTop: Platform.OS === "android" ? 12 : 0,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  pointsPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  pointsText: {
    color: theme.colors.textPrimary,
    fontWeight: "900",
    fontSize: 12,
  },
  headerTitleBold: {
    fontSize: 28,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -1,
  },
  headerPill: {
    backgroundColor: theme.colors.textPrimary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    transform: [{ rotate: "-2deg" }],
  },
  headerPillText: {
    color: theme.colors.surface,
    fontSize: 10,
    fontWeight: "900",
  },
  headerBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 4,
  },
  headerDivider: {
    height: 2,
    backgroundColor: theme.colors.textPrimary,
    opacity: 0.1,
    marginHorizontal: 20,
  },

  /* Calendar UI Improvements */
  calendarCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderRadius: 24,
    padding: 16,
    borderBottomWidth: 7,
    marginBottom: 24,
  },
  calendarHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  calendarTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  calendarMonth: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  calendarStrip: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 4,
  },
  calendarDay: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    gap: 8,
    borderRadius: 14,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  calendarDaySelected: {
    backgroundColor: theme.colors.textPrimary,
    borderColor: theme.colors.textPrimary,
  },
  calendarDayToday: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.background,
  },
  calendarDayDisabled: {
    opacity: 0.3,
  },
  calendarDayName: {
    fontSize: 8,
    fontWeight: "900",
    color: theme.colors.textSecondary,
  },
  calendarDayDate: {
    fontSize: 13,
    fontWeight: "900",
    color: theme.colors.textPrimary,
  },
  calendarDayTextActive: {
    color: theme.colors.surface,
  },
  textDisabled: {
    color: theme.colors.textSecondary,
  },
  calendarDayCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  circleEmpty: { borderColor: "transparent" },
  circleProgress: {
    borderColor: theme.colors.accent,
    backgroundColor: "rgba(252, 81, 133, 0.1)",
  },
  circleCompleted: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primary,
  },
  circleSelected: { borderColor: "transparent" },
  circleDisabled: { borderColor: "transparent" },

  /* Routine & Counter UI */
  habitTypeLabelText: {
    fontSize: 8,
    fontWeight: "900",
    color: theme.colors.textSecondary,
    letterSpacing: 0.5,
  },
  counterActions: {
    flexDirection: "row",
    gap: 8,
  },
  counterBtnMini: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 3,
  },
  counterBtnPrimary: {
    backgroundColor: theme.colors.accent,
  },
  counterBtnText: {
    fontSize: 16,
    fontWeight: "900",
    color: theme.colors.textPrimary,
  },
  actionBtnCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 3,
  },
  actionBtnCircleDone: {
    backgroundColor: "transparent",
    borderWidth: 0,
  },

  mainFab: {
    position: "absolute",
    bottom: 24,
    right: 24,
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: "#4E3629",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 6,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
});
