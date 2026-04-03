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
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { getWeekKey, useAppContext } from "../../contexts/AppContext";
import theme from "../../constants/theme";
import { haptics } from "../../utils/haptics";
import { getFeedbackMessage, getSuggestedRoutines } from "../../utils/feedback";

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

const WIDGET_ACCENT = {
  list: theme.colors.primary,
  note: theme.colors.accent,
  calendar: theme.colors.primary,
  heart: theme.colors.accent,
  cart: theme.colors.accent,
  book: theme.colors.primary,
  star: theme.colors.accent,
  inbox: theme.colors.primary,
  alert: theme.colors.accent,
  tasks: theme.colors.primary,
  activity: theme.colors.primary,
  coffee: theme.colors.accent,
  target: theme.colors.primary,
  zap: theme.colors.accent,
  moon: theme.colors.accent,
  sun: theme.colors.primary,
  dumbbell: theme.colors.primary,
  briefcase: theme.colors.accent,
  music: theme.colors.primary,
  wallet: theme.colors.accent,
  camera: theme.colors.primary,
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

const getWeekRange = (date) => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = (day + 6) % 7;
  const monday = new Date(d);
  monday.setDate(d.getDate() - diff);
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  return { start: monday, end: sunday };
};

const getMonthRange = (date) => {
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = new Date(
    date.getFullYear(),
    date.getMonth() + 1,
    0,
    23,
    59,
    59,
    999,
  );
  return { start, end };
};

const formatDuration = (hours = 0, minutes = 25) => {
  if (hours > 0 && minutes > 0) return `${hours}H ${minutes}M`;
  if (hours > 0) return `${hours}H`;
  return `${minutes}M`;
};

const getCounterCountForDate = (habit, date) => {
  const weekKey = getWeekKey(date);
  const dayIndex = getDayIndex(date);
  return habit.counters?.[weekKey]?.[dayIndex] || 0;
};

const isHabitCompleteOnDate = (habit, date) => {
  const weekKey = getWeekKey(date);
  const dayIndex = getDayIndex(date);

  if (habit.checkedDays?.[weekKey]?.includes(dayIndex)) {
    return true;
  }

  if ((habit.habitType || "check") === "counter") {
    return getCounterCountForDate(habit, date) >= (habit.counterTarget || 1);
  }

  return false;
};

const calculateProgress = (habits, startDate, endDate) => {
  if (habits.length === 0) return 0;
  let totalPossible = 0;
  let totalCompleted = 0;

  const cursor = new Date(startDate);
  const end = new Date(endDate);

  while (cursor <= end) {
    totalPossible += habits.length;
    habits.forEach((habit) => {
      if (isHabitCompleteOnDate(habit, cursor)) {
        totalCompleted++;
      }
    });
    cursor.setDate(cursor.getDate() + 1);
  }

  return totalPossible > 0
    ? Math.round((totalCompleted / totalPossible) * 100)
    : 0;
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

const CalendarDay = ({ date, isSelected, isToday, onSelect, habits }) => {
  if (!date) return <View style={styles.calendarDayEmpty} />;

  const dayName = date
    .toLocaleDateString("en-US", { weekday: "short" })
    .toUpperCase();
  const dayDate = date.getDate();
  const isCompleted =
    habits.length > 0 && habits.every((h) => isHabitCompleteOnDate(h, date));
  const hasProgress = habits.some((h) => isHabitCompleteOnDate(h, date));

  return (
    <TouchableOpacity
      onPress={() => onSelect(date)}
      style={[
        styles.calendarDay,
        isSelected && styles.calendarDaySelected,
        isToday && !isSelected && styles.calendarDayToday,
      ]}
      activeOpacity={0.8}
    >
      <Text
        style={[
          styles.calendarDayName,
          isSelected && styles.calendarDayTextSelected,
        ]}
      >
        {dayName}
      </Text>
      <Text
        style={[
          styles.calendarDayDate,
          isSelected && styles.calendarDayTextSelected,
        ]}
      >
        {dayDate}
      </Text>
      {isCompleted ? (
        <View style={styles.calendarProgressCheck}>
          <Check size={8} color={theme.colors.surface} strokeWidth={5} />
        </View>
      ) : hasProgress ? (
        <View style={styles.calendarProgressDot} />
      ) : null}
    </TouchableOpacity>
  );
};

const Calendar = ({ habits, today, selectedDate, onDateSelect }) => {
  const router = useRouter();
  const completedOnSelectedDate = useMemo(
    () =>
      habits.filter((habit) => isHabitCompleteOnDate(habit, selectedDate))
        .length,
    [habits, selectedDate],
  );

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
    <View style={styles.calendarContainer}>
      <TouchableOpacity
        onPress={() => router.push("/calendar")}
        style={styles.calendarHeader}
        activeOpacity={0.7}
      >
        <View style={styles.calendarTitleGroup}>
          <CalendarIcon size={16} color={theme.colors.textPrimary} />
          <Text style={styles.calendarTitle}>
            {today
              .toLocaleDateString("en-US", { month: "long", year: "numeric" })
              .toUpperCase()}
          </Text>
        </View>
        <View style={styles.calendarSummaryPill}>
          <Text style={styles.calendarSummaryText}>
            {completedOnSelectedDate}/{habits.length} DONE
          </Text>
        </View>
        <ChevronRight size={20} color={theme.colors.textPrimary} />
      </TouchableOpacity>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.calendarStrip}
      >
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
      </ScrollView>

      <View style={styles.calendarLegendRow}>
        <View style={styles.legendItem}>
          <View style={styles.legendDone} />
          <Text style={styles.legendText}>DONE</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={styles.legendPartial} />
          <Text style={styles.legendText}>PARTIAL</Text>
        </View>
      </View>
    </View>
  );
};

const FeedbackSection = ({ habits, streak, score }) => {
  const message = useMemo(
    () => getFeedbackMessage(habits, streak, score),
    [streak, score, habits],
  );

  return (
    <Animated.View entering={FadeInDown.delay(200)} style={styles.feedbackCard}>
      <Text style={styles.feedbackText}>{message.toUpperCase()}</Text>
    </Animated.View>
  );
};

const SuggestedRoutines = ({ habits }) => {
  const router = useRouter();
  const suggestions = useMemo(() => getSuggestedRoutines(habits), [habits]);

  if (suggestions.length === 0) return null;

  return (
    <View style={styles.suggestionsContainer}>
      <Text style={styles.sectionTitle}>SUGGESTED FOR YOU</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.suggestionsScroll}
      >
        {suggestions.map((item, idx) => (
          <TouchableOpacity
            key={idx}
            style={[styles.suggestionCard, { borderColor: item.color }]}
            onPress={() => router.push("/(main)/habits")}
          >
            <Text style={styles.suggestionTime}>{item.time.toUpperCase()}</Text>
            <Text style={styles.suggestionTitle}>
              {item.title.toUpperCase()}
            </Text>
            <Plus size={16} color={theme.colors.textPrimary} strokeWidth={3} />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

const ProgressRow = ({ label, value, progress, color }) => (
  <View style={styles.progressMetricRow}>
    <View style={styles.progressMetricHead}>
      <Text style={styles.progressMetricLabel}>{label}</Text>
      <Text style={styles.progressMetricValue}>{value}</Text>
    </View>
    <View style={styles.progressMetricTrack}>
      <View
        style={[
          styles.progressMetricFill,
          {
            backgroundColor: color,
            width: `${Math.max(0, Math.min(progress, 100))}%`,
          },
        ]}
      />
    </View>
  </View>
);

const HabitCardBrutalist = React.memo(({ habit, onAction, today, index }) => {
  const habitType = habit.habitType || "check";
  const accentColor = habit.color || theme.colors.primary;
  const Icon = HABIT_ICONS[habit.iconName] || Flower2;
  const counterCount = getCounterCountForDate(habit, today);
  const counterTarget = habit.counterTarget || 1;
  const counterProgress = Math.min((counterCount / counterTarget) * 100, 100);
  const isCompleted = isHabitCompleteOnDate(habit, today);

  const bgStyle = isCompleted
    ? styles.habitCardDone
    : { backgroundColor: theme.colors.surface };
  const textStyle = isCompleted
    ? { color: theme.colors.textSecondary }
    : { color: theme.colors.textPrimary };
  const titleStyle = isCompleted
    ? [styles.habitTitle, textStyle, { textDecorationLine: "line-through" }]
    : [styles.habitTitle, textStyle];

  return (
    <Animated.View
      entering={FadeInDown.duration(300).delay(index * 50)}
      style={[styles.habitCard, bgStyle]}
    >
      <View style={styles.habitTopRow}>
        <View
          style={[
            styles.habitIconBox,
            {
              backgroundColor: isCompleted
                ? theme.colors.surfaceMuted
                : accentColor,
            },
          ]}
        >
          <Icon
            size={16}
            color={
              isCompleted
                ? theme.colors.textSecondary
                : theme.colors.textPrimary
            }
            strokeWidth={3}
          />
        </View>
        <View style={styles.habitTitleBox}>
          <Text style={titleStyle} numberOfLines={1}>
            {habit.title.toUpperCase()}
          </Text>
          <Text style={[styles.habitSubtitle, textStyle]}>
            {habitType === "timer"
              ? formatDuration(habit.timerHours, habit.timerMinutes)
              : habitType === "counter"
                ? `TARGET: ${counterTarget}`
                : "DAILY GOAL"}
          </Text>
        </View>
        <TouchableOpacity
          style={[
            styles.habitActionBtn,
            isCompleted
              ? styles.habitActionBtnDone
              : { backgroundColor: theme.colors.textPrimary },
          ]}
          onPress={() => onAction(habit)}
          activeOpacity={0.8}
        >
          {isCompleted ? (
            <Check
              size={16}
              color={theme.colors.textSecondary}
              strokeWidth={4}
            />
          ) : habitType === "timer" ? (
            <Timer size={16} color={theme.colors.surface} strokeWidth={3} />
          ) : habitType === "counter" ? (
            <Plus size={16} color={theme.colors.surface} strokeWidth={4} />
          ) : (
            <Check size={16} color={theme.colors.surface} strokeWidth={4} />
          )}
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.habitStatsRow,
          isCompleted && {
            opacity: 0.5,
            borderColor: theme.colors.textSecondary,
          },
        ]}
      >
        {habitType === "counter" ? (
          <>
            <View style={styles.habitStatCol}>
              <Text style={styles.habitStatLabel}>CURRENT</Text>
              <Text style={styles.habitStatValue}>{counterCount}</Text>
            </View>
            <View style={styles.habitStatCol}>
              <Text style={styles.habitStatLabel}>TARGET</Text>
              <Text style={styles.habitStatValue}>{counterTarget}</Text>
            </View>
            <View style={styles.habitStatCol}>
              <Text style={styles.habitStatLabel}>PROGRESS</Text>
              <Text style={styles.habitStatValue}>
                {Math.round(counterProgress)}%
              </Text>
            </View>
          </>
        ) : (
          <>
            <View style={styles.habitStatCol}>
              <Text style={styles.habitStatLabel}>STATUS</Text>
              <Text style={styles.habitStatValue}>
                {isCompleted ? "DONE" : "PENDING"}
              </Text>
            </View>
            <View style={styles.habitStatCol}>
              <Text style={styles.habitStatLabel}>TYPE</Text>
              <Text style={styles.habitStatValue}>
                {habitType === "timer" ? "TIMER" : "STANDARD"}
              </Text>
            </View>
          </>
        )}
      </View>

      {habitType === "counter" && !isCompleted && (
        <View style={styles.habitRowBarBg}>
          <View
            style={[
              styles.habitRowBarFill,
              { backgroundColor: accentColor, width: `${counterProgress}%` },
            ]}
          />
        </View>
      )}
    </Animated.View>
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
  } = useAppContext();
  const router = useRouter();
  const today = startOfDay(new Date());
  const [selectedDate, setSelectedDate] = React.useState(today);
  const todayKey = getWeekKey(selectedDate);
  const todayIndex = getDayIndex(selectedDate);

  const dailyFocusTime = useMemo(
    () => getDailyFocusTime(selectedDate),
    [getDailyFocusTime, selectedDate],
  );

  const weeklyProgress = useMemo(() => {
    const { start, end } = getWeekRange(new Date());
    const currentEnd = new Date() < end ? new Date() : end;
    return calculateProgress(habits, start, currentEnd);
  }, [habits]);

  const monthlyProgress = useMemo(() => {
    const { start, end } = getMonthRange(new Date());
    const currentEnd = new Date() < end ? new Date() : end;
    return calculateProgress(habits, start, currentEnd);
  }, [habits]);

  const listWidgets = useMemo(
    () => widgets.filter((widget) => widget.type === "list"),
    [widgets],
  );

  const pinnedWidgetIds = useMemo(() => {
    if (Array.isArray(homePreferences?.pinnedWidgetIds)) {
      return homePreferences.pinnedWidgetIds;
    }
    if (homePreferences?.pinnedTaskWidgetId) {
      return [homePreferences.pinnedTaskWidgetId];
    }
    return listWidgets[0] ? [listWidgets[0].id] : [];
  }, [
    homePreferences?.pinnedWidgetIds,
    homePreferences?.pinnedTaskWidgetId,
    listWidgets,
  ]);

  const pinnedWidgets = useMemo(() => {
    return listWidgets.filter((w) => pinnedWidgetIds.includes(w.id));
  }, [listWidgets, pinnedWidgetIds]);

  const allPinnedTasks = useMemo(
    () => pinnedWidgets.flatMap((w) => w.items || []),
    [pinnedWidgets],
  );
  const allPendingTasks = useMemo(
    () => allPinnedTasks.filter((t) => !t.completed),
    [allPinnedTasks],
  );
  const completedPinnedTasks = allPinnedTasks.length - allPendingTasks.length;
  const focusMinutes = useMemo(
    () => Math.floor(dailyFocusTime / 60),
    [dailyFocusTime],
  );
  const habitsPercent = useMemo(
    () =>
      habits.length > 0
        ? Math.round((completedHabitsCount / habits.length) * 100)
        : 0,
    [completedHabitsCount, habits.length],
  );
  const tasksPercent = useMemo(
    () =>
      allPinnedTasks.length > 0
        ? Math.round((completedPinnedTasks / allPinnedTasks.length) * 100)
        : 0,
    [completedPinnedTasks, allPinnedTasks.length],
  );

  const completedHabitsCount = useMemo(
    () =>
      habits.filter((habit) => isHabitCompleteOnDate(habit, selectedDate))
        .length,
    [habits, selectedDate],
  );
  const dailyStreak = useMemo(
    () => calculateDailyStreak(habits, today),
    [habits, today],
  );

  const productivityScore = useMemo(() => {
    if (habits.length === 0 && pinnedWidgets.length === 0) return 0;
    let score = 0;
    if (habits.length > 0) {
      score += (completedHabitsCount / habits.length) * 70;
    } else {
      score += 35;
    }
    if (allPinnedTasks.length > 0) {
      score += (completedPinnedTasks / allPinnedTasks.length) * 30;
    } else if (pinnedWidgets.length > 0 && allPinnedTasks.length === 0) {
      score += 30;
    }
    return Math.min(Math.round(score), 100);
  }, [
    completedHabitsCount,
    habits.length,
    completedPinnedTasks,
    allPinnedTasks.length,
    pinnedWidgets,
  ]);

  const openSettings = useCallback(() => {
    haptics.selection();
    router.push("/settings");
  }, [router]);

  const handleHabitAction = useCallback(
    (habit) => {
      const habitType = habit.habitType || "check";

      if (habitType === "timer") {
        haptics.medium();
        const targetMinutes =
          (habit.timerHours || 0) * 60 + (habit.timerMinutes || 25);
        const params = [
          `habitId=${habit.id}`,
          `targetMinutes=${targetMinutes}`,
          `habitTitle=${encodeURIComponent(habit.title)}`,
          habit.linkedRoutineName
            ? `routineName=${encodeURIComponent(habit.linkedRoutineName)}`
            : "",
        ]
          .filter(Boolean)
          .join("&");
        router.push(`/(main)/focus?${params}`);
        return;
      }

      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

      if (habitType === "counter") {
        let completedNow = false;
        setHabits((prev) =>
          prev.map((h) => {
            if (h.id !== habit.id) return h;
            const target = h.counterTarget || 1;
            const current = h.counters?.[todayKey]?.[todayIndex] || 0;
            const nextCount = Math.min(target, current + 1);
            const checkedDays = h.checkedDays?.[todayKey] || [];
            const nextCheckedDays =
              nextCount >= target && !checkedDays.includes(todayIndex)
                ? [...checkedDays, todayIndex]
                : checkedDays;

            if (nextCount >= target && current < target) completedNow = true;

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
        if (completedNow) haptics.success();
        else haptics.selection();
      } else {
        haptics.success();
        setHabits((prev) =>
          prev.map((h) => {
            if (h.id !== habit.id) return h;
            const checkedDays = h.checkedDays?.[todayKey] || [];
            if (checkedDays.includes(todayIndex)) return h;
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
      let markedComplete = false;
      setWidgets((prev) =>
        prev.map((widget) => {
          if (widget.id !== widgetId) return widget;
          return {
            ...widget,
            items: (widget.items || []).map((item) => {
              if (item.id !== taskId) return item;
              const nextCompleted = !item.completed;
              markedComplete = nextCompleted;
              return { ...item, completed: nextCompleted };
            }),
          };
        }),
      );
      if (markedComplete) haptics.success();
      else haptics.selection();
    },
    [setWidgets],
  );

  const sortedHabits = useMemo(() => {
    const incomplete = habits.filter((h) => !isHabitCompleteOnDate(h, today));
    const complete = habits.filter((h) => isHabitCompleteOnDate(h, today));
    return [...incomplete, ...complete];
  }, [habits, today]);

  const activeTimerPill = activeTimer ? (
    <Animated.View
      entering={FadeInDown.duration(300)}
      style={styles.activeTimerBar}
    >
      <View style={styles.activeTimerLeft}>
        <Timer size={18} color={theme.colors.textPrimary} strokeWidth={3} />
        <Text style={styles.activeTimerText}>ACTIVE FOCUS</Text>
      </View>
      <Text style={styles.activeTimerClock}>
        {`${Math.floor(activeTimer.remainingSeconds / 60)}:${String(activeTimer.remainingSeconds % 60).padStart(2, "0")}`}
      </Text>
    </Animated.View>
  ) : null;

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={theme.colors.background}
      />
      <ScreenWrapper>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerGreeting}>TODAY</Text>
            <View style={styles.headerDateBox}>
              <Text style={styles.headerDateText}>
                {today
                  .toLocaleDateString("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                  })
                  .toUpperCase()}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={openSettings}
            style={styles.headerButton}
            activeOpacity={0.8}
          >
            <Settings
              size={20}
              color={theme.colors.textPrimary}
              strokeWidth={3}
            />
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Padding container for content since header is now fixed */}
          <View style={styles.contentPadding}>
            {/* Calendar Strip/Grid */}
            <Calendar
              habits={habits}
              today={today}
              selectedDate={selectedDate}
              onDateSelect={(date) => {
                haptics.selection();
                setSelectedDate(date);
              }}
            />

            <FeedbackSection
              habits={habits}
              streak={dailyStreak}
              score={productivityScore}
            />

            {/* Progress Master Card */}
            <Animated.View
              entering={FadeInDown.duration(400)}
              style={styles.progressCard}
            >
              <View style={styles.progressTopRow}>
                <View style={styles.progressIconBox}>
                  <BarChart2
                    size={16}
                    color={theme.colors.textPrimary}
                    strokeWidth={3}
                  />
                </View>
                <Text style={styles.progressTitle}>TODAY SNAPSHOT</Text>
                <View style={styles.scorePill}>
                  <Text style={styles.scorePillText}>{productivityScore}%</Text>
                </View>
              </View>

              <View style={styles.progressDateBox}>
                <Text style={styles.progressDateText}>
                  {selectedDate
                    .toLocaleDateString("en-US", {
                      day: "numeric",
                      month: "short",
                    })
                    .toUpperCase()}
                </Text>
              </View>

              <View style={styles.progressMetricsWrap}>
                <ProgressRow
                  label="Habits"
                  value={`${completedHabitsCount}/${habits.length || 0}`}
                  progress={habitsPercent}
                  color={theme.colors.primary}
                />
                <ProgressRow
                  label="Tasks"
                  value={`${completedPinnedTasks}/${allPinnedTasks.length || 0}`}
                  progress={tasksPercent}
                  color={theme.colors.accent}
                />
              </View>

              <View style={styles.overviewGrid}>
                <View style={styles.overviewCellDark}>
                  <Text style={styles.overviewLabelDark}>FOCUS</Text>
                  <Text style={styles.overviewValueDark}>{focusMinutes}M</Text>
                </View>
                <View style={styles.overviewCellDark}>
                  <Text style={styles.overviewLabelDark}>OPEN TASKS</Text>
                  <Text style={styles.overviewValueDark}>
                    {allPendingTasks.length}
                  </Text>
                </View>
                <View style={styles.overviewCellDark}>
                  <Text style={styles.overviewLabelDark}>STREAK</Text>
                  <Text style={styles.overviewValueDark}>{dailyStreak}D</Text>
                </View>
                <View style={styles.overviewCellDark}>
                  <Text style={styles.overviewLabelDark}>DONE TODAY</Text>
                  <Text style={styles.overviewValueDark}>
                    {completedHabitsCount}
                  </Text>
                </View>
              </View>

              <View style={styles.extraProgressRow}>
                <View style={styles.extraProgressItem}>
                  <Text style={styles.extraProgressLabel}>WEEKLY</Text>
                  <Text style={styles.extraProgressValue}>
                    {weeklyProgress}%
                  </Text>
                </View>
                <View style={styles.extraProgressDivider} />
                <View style={styles.extraProgressItem}>
                  <Text style={styles.extraProgressLabel}>MONTHLY</Text>
                  <Text style={styles.extraProgressValue}>
                    {monthlyProgress}%
                  </Text>
                </View>
              </View>
            </Animated.View>

            <SuggestedRoutines habits={habits} />

            {activeTimerPill}

            {/* Habits Section */}
            <View style={styles.habitsSection}>
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionHeaderLeft}>
                  <View
                    style={[
                      styles.sectionIconWrap,
                      { backgroundColor: theme.colors.primary },
                    ]}
                  >
                    <Flower2
                      size={14}
                      color={theme.colors.textPrimary}
                      strokeWidth={3}
                    />
                  </View>
                  <Text style={styles.sectionTitle}>DAILY HABITS</Text>
                </View>
              </View>

              {!habits.length ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>NO HABITS DEPLOYED</Text>
                  <Text style={styles.emptySub}>
                    GO TO HABITS TAB TO CREATE ONE.
                  </Text>
                </View>
              ) : (
                <View style={styles.habitsList}>
                  {sortedHabits.map((habit, index) => (
                    <HabitCardBrutalist
                      key={habit.id}
                      habit={habit}
                      today={selectedDate}
                      index={index}
                      onAction={handleHabitAction}
                    />
                  ))}
                </View>
              )}
            </View>

            {/* Task Previews (Pinned Widgets) */}
            <View style={[styles.habitsSection, { marginTop: 20 }]}>
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionHeaderLeft}>
                  <View
                    style={[
                      styles.sectionIconWrap,
                      { backgroundColor: theme.colors.accent },
                    ]}
                  >
                    <LayoutGrid
                      size={14}
                      color={theme.colors.surface}
                      strokeWidth={3}
                    />
                  </View>
                  <Text style={styles.sectionTitle}>PINNED TASKS</Text>
                </View>
              </View>

              {pinnedWidgets.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>NO WIDGETS PINNED</Text>
                  <Text style={styles.emptySub}>
                    GO TO SETTINGS TO PIN TASK LISTS.
                  </Text>
                </View>
              ) : (
                pinnedWidgets.map((widget, wIdx) => {
                  const tasks = widget.items || [];
                  const pending = tasks.filter((t) => !t.completed);
                  const done = tasks.length - pending.length;
                  const WidgetIcon =
                    WIDGET_ICONS[widget.iconName] || LayoutGrid;
                  const accent =
                    WIDGET_ACCENT[widget.iconName] || theme.colors.primary;

                  return (
                    <Animated.View
                      key={widget.id}
                      entering={FadeInDown.duration(400).delay(
                        200 + wIdx * 100,
                      )}
                      style={styles.taskListContainer}
                    >
                      <View
                        style={[
                          styles.taskCardAccentBar,
                          { backgroundColor: accent },
                        ]}
                      />

                      <View style={styles.taskHeaderRow}>
                        <View style={styles.taskHeaderMain}>
                          <View
                            style={[
                              styles.taskWidgetIconBox,
                              { backgroundColor: accent },
                            ]}
                          >
                            <WidgetIcon
                              size={14}
                              color={theme.colors.textPrimary}
                              strokeWidth={2.6}
                            />
                          </View>
                          <View>
                            <Text style={styles.taskWidgetTitle}>
                              {widget.title.toUpperCase()}
                            </Text>
                            <Text style={styles.taskWidgetMeta}>
                              {done}/{tasks.length || 0} DONE
                            </Text>
                          </View>
                        </View>

                        <View style={styles.taskCountPill}>
                          <Text style={styles.taskCountPillText}>
                            {pending.length} OPEN
                          </Text>
                        </View>
                      </View>
                      {pending.length === 0 ? (
                        <View style={styles.emptyList}>
                          <CheckSquare
                            size={16}
                            color={theme.colors.textSecondary}
                            strokeWidth={3}
                          />
                          <Text style={styles.emptyListText}>
                            ALL CAUGHT UP
                          </Text>
                        </View>
                      ) : (
                        <>
                          {pending.slice(0, 3).map((task, idx) => (
                            <TouchableOpacity
                              key={task.id}
                              style={[
                                styles.taskRow,
                                idx === 0 && { borderTopWidth: 0 },
                              ]}
                              onPress={() =>
                                handleToggleTask(widget.id, task.id)
                              }
                              activeOpacity={0.7}
                            >
                              <View style={styles.taskCheck}>
                                <Check
                                  size={12}
                                  color={theme.colors.surface}
                                  strokeWidth={4}
                                />
                              </View>
                              <Text style={styles.taskText} numberOfLines={1}>
                                {task.title.toUpperCase()}
                              </Text>
                              <ChevronRight
                                size={14}
                                color={theme.colors.textSecondary}
                                strokeWidth={3}
                              />
                            </TouchableOpacity>
                          ))}
                          {pending.length > 3 && (
                            <View style={styles.taskMoreRow}>
                              <Text style={styles.taskMoreText}>
                                + {pending.length - 3} MORE
                              </Text>
                            </View>
                          )}
                        </>
                      )}
                    </Animated.View>
                  );
                })
              )}
            </View>
          </View>

          <View style={styles.footerSpacer} />
        </ScrollView>
      </ScreenWrapper>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  contentPadding: {
    paddingHorizontal: 16,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 3,
    borderColor: theme.colors.textPrimary,
    backgroundColor: theme.colors.background,
    marginBottom: 12,
  },
  headerLeft: {
    flex: 1,
    justifyContent: "center",
  },
  headerGreeting: {
    fontSize: 28,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -1,
    lineHeight: 30,
  },
  headerDateBox: {
    backgroundColor: theme.colors.textPrimary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: "flex-start",
    marginTop: 4,
    transform: [{ rotate: "-1.5deg" }],
  },
  headerDateText: {
    color: theme.colors.surface,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  headerButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },

  progressCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 6,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  progressTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  progressIconBox: {
    width: 28,
    height: 28,
    backgroundColor: theme.colors.primary,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  progressTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.4,
  },
  scorePill: {
    backgroundColor: theme.colors.textPrimary,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  scorePillText: {
    color: theme.colors.surface,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  progressMetricsWrap: {
    gap: 10,
    marginTop: 12,
  },
  progressMetricRow: {
    gap: 6,
  },
  progressMetricHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  progressMetricLabel: {
    fontSize: 11,
    fontWeight: "900",
    color: theme.colors.textPrimary,
  },
  progressMetricValue: {
    fontSize: 11,
    fontWeight: "900",
    color: theme.colors.textSecondary,
  },
  progressMetricTrack: {
    height: 10,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    overflow: "hidden",
  },
  progressMetricFill: {
    height: "100%",
  },
  progressDateBox: {
    marginTop: 8,
    backgroundColor: theme.colors.primaryBg,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignSelf: "flex-start",
  },
  progressDateText: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  overviewGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 14,
  },
  overviewCellDark: {
    width: "47%",
    backgroundColor: theme.colors.darkBlue,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  overviewLabelDark: {
    fontSize: 8,
    fontWeight: "900",
    color: "rgba(255,255,255,0.75)",
    letterSpacing: 0.5,
  },
  overviewValueDark: {
    fontSize: 15,
    fontWeight: "900",
    color: theme.colors.surface,
    marginTop: 2,
    letterSpacing: -0.3,
  },

  activeTimerBar: {
    backgroundColor: theme.colors.accent,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  activeTimerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  activeTimerText: {
    fontSize: 12,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  activeTimerClock: {
    fontSize: 16,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    fontVariant: ["tabular-nums"],
  },

  taskListContainer: {
    backgroundColor: theme.colors.surface,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    overflow: "hidden",
  },
  taskCardAccentBar: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    height: 5,
  },
  taskHeaderRow: {
    marginBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  taskHeaderMain: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    paddingRight: 10,
  },
  taskWidgetIconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  taskWidgetTitle: {
    fontSize: 12,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  taskWidgetMeta: {
    fontSize: 9,
    fontWeight: "900",
    color: theme.colors.textSecondary,
    letterSpacing: 0.5,
    marginTop: 2,
  },
  taskCountPill: {
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  taskCountPillText: {
    fontSize: 9,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 2,
    borderTopColor: theme.colors.surfaceMuted,
  },
  taskCheck: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.textPrimary,
  },
  taskText: {
    fontSize: 12,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    flex: 1,
    letterSpacing: 0.5,
  },
  taskMoreRow: {
    paddingTop: 8,
    marginTop: 4,
    alignItems: "center",
    borderTopWidth: 2,
    borderTopColor: theme.colors.surfaceMuted,
    backgroundColor: theme.colors.primaryBg,
    borderRadius: 8,
    paddingBottom: 8,
  },
  taskMoreText: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textSecondary,
    letterSpacing: 1,
  },
  emptyList: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
  },
  emptyListText: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textSecondary,
    letterSpacing: 0.5,
  },

  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },

  habitsSection: {
    marginTop: 4,
  },
  habitsList: {
    gap: 10,
  },

  habitCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
    borderRadius: 14,
    padding: 12,
    overflow: "hidden",
  },
  habitCardDone: {
    backgroundColor: theme.colors.surfaceMuted,
    borderBottomWidth: 2.5,
    borderColor: theme.colors.textSecondary,
    transform: [{ translateY: 2.5 }],
  },
  habitTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  habitIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  habitTitleBox: {
    flex: 1,
  },
  habitTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -0.5,
    marginBottom: 2,
  },
  habitSubtitle: {
    fontSize: 9,
    fontWeight: "900",
    color: theme.colors.textSecondary,
    letterSpacing: 0.5,
  },
  habitActionBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  habitActionBtnDone: {
    backgroundColor: "transparent",
    borderColor: theme.colors.textSecondary,
    borderStyle: "dashed",
  },

  habitStatsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 10,
    marginTop: 10,
    borderTopWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  habitStatCol: {
    alignItems: "flex-start",
  },
  habitStatLabel: {
    fontSize: 8,
    fontWeight: "900",
    color: theme.colors.textSecondary,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  habitStatValue: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -0.5,
  },

  habitRowBarBg: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: "transparent",
    borderTopWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  habitRowBarFill: {
    height: "100%",
    borderRightWidth: 2,
    borderColor: theme.colors.textPrimary,
  },

  emptyCard: {
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderStyle: "dashed",
    borderRadius: 14,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    marginBottom: 4,
    letterSpacing: -0.5,
  },
  emptySub: {
    fontSize: 10,
    color: theme.colors.textSecondary,
    textAlign: "center",
    fontWeight: "900",
    letterSpacing: 0.5,
  },

  footerSpacer: {
    height: 60,
  },

  // Calendar Styles
  calendarContainer: {
    backgroundColor: theme.colors.surface,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
    borderRadius: 16,
    padding: 12,
    marginBottom: 16,
  },
  calendarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    marginBottom: 12,
    paddingHorizontal: 4,
    gap: 8,
  },
  calendarTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  calendarTitle: {
    fontSize: 13,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  calendarSummaryPill: {
    marginLeft: "auto",
    backgroundColor: theme.colors.primaryBg,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  calendarSummaryText: {
    fontSize: 9,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  expandButton: {
    padding: 4,
  },
  calendarStrip: {
    paddingBottom: 4,
    gap: 8,
  },
  calendarDay: {
    width: 45,
    height: 60,
    backgroundColor: theme.colors.surface,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  calendarDaySelected: {
    backgroundColor: theme.colors.primary,
    borderBottomWidth: 4,
    transform: [{ translateY: -2 }],
  },
  calendarDayToday: {
    borderColor: theme.colors.primary,
    borderWidth: 3,
  },
  calendarDayName: {
    fontSize: 8,
    fontWeight: "900",
    color: theme.colors.textSecondary,
  },
  calendarDayDate: {
    fontSize: 16,
    fontWeight: "900",
    color: theme.colors.textPrimary,
  },
  calendarDayTextSelected: {
    color: theme.colors.textPrimary,
  },
  calendarProgressDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.accent,
    position: "absolute",
    bottom: 6,
  },
  calendarProgressCheck: {
    position: "absolute",
    bottom: 4,
    backgroundColor: theme.colors.success,
    borderRadius: 4,
    padding: 1,
  },
  calendarLegendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 2,
    borderColor: theme.colors.borderLight,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDone: {
    width: 10,
    height: 10,
    borderRadius: 3,
    backgroundColor: theme.colors.success,
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
  },
  legendPartial: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.colors.accent,
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
  },
  legendText: {
    fontSize: 9,
    fontWeight: "900",
    color: theme.colors.textSecondary,
    letterSpacing: 0.4,
  },
  calendarGrid: {
    paddingTop: 4,
  },
  weekDaysRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  weekDayLabel: {
    width: 40,
    textAlign: "center",
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textSecondary,
  },
  daysGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    justifyContent: "center",
  },
  calendarDayEmpty: {
    width: 40,
    height: 50,
  },

  // Extra Progress Styles
  extraProgressRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 2,
    borderColor: "rgba(54, 79, 107, 0.15)",
  },
  extraProgressItem: {
    flex: 1,
    alignItems: "center",
  },
  extraProgressDivider: {
    width: 2,
    height: 24,
    backgroundColor: "rgba(54, 79, 107, 0.15)",
  },
  extraProgressLabel: {
    fontSize: 9,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    opacity: 0.7,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  extraProgressValue: {
    fontSize: 18,
    fontWeight: "900",
    color: theme.colors.textPrimary,
  },

  // Feedback Styles
  feedbackCard: {
    backgroundColor: theme.colors.textPrimary,
    padding: 12,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    marginBottom: 16,
    borderBottomWidth: 5,
    transform: [{ rotate: "0.5deg" }],
  },
  feedbackText: {
    color: theme.colors.surface,
    fontSize: 12,
    fontWeight: "900",
    textAlign: "center",
    letterSpacing: 0.5,
  },

  // Suggestions
  suggestionsContainer: {
    marginBottom: 20,
  },
  suggestionsScroll: {
    gap: 12,
    paddingVertical: 4,
  },
  suggestionCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderRadius: 14,
    padding: 12,
    width: 140,
    borderBottomWidth: 5,
    alignItems: "center",
    gap: 4,
  },
  suggestionTime: {
    fontSize: 8,
    fontWeight: "900",
    color: theme.colors.textSecondary,
  },
  suggestionTitle: {
    fontSize: 12,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    textAlign: "center",
    height: 32,
  },
});
