import React, { useCallback, useEffect, useMemo } from "react";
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
import Animated, {
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  useAnimatedProps,
  withTiming,
  Easing,
  interpolate,
  Extrapolation,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import ScreenWrapper from "../../components/Common/ScreenWrapper";
import {
  Check,
  ChevronRight,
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
  Plus,
  Settings,
  Timer,
  CheckSquare,
  Flame,
  BarChart2,
  TrendingUp,
  LayoutGrid,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { getWeekKey, useAppContext } from "../../contexts/AppContext";
import theme from "../../constants/theme";
import { haptics } from "../../utils/haptics";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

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
  const day = date.getDay();
  return day === 0 ? 6 : day - 1;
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

const ProgressRing = ({ progress, total, current }) => {
  const size = 80;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const arcLength = circumference * 0.75;

  const progressValue = useSharedValue(0);

  useEffect(() => {
    progressValue.value = withTiming(progress, {
      duration: 1500,
      easing: Easing.out(Easing.exp),
    });
  }, [progress]);

  const animatedProps = useAnimatedProps(() => {
    const currentArc = arcLength * progressValue.value;
    return {
      strokeDashoffset: arcLength - currentArc,
    };
  });

  return (
    <View style={styles.ringContainer}>
      <Svg width={size} height={size}>
        <Circle
          stroke={theme.colors.surface}
          fill="none"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          strokeDasharray={`${arcLength} ${circumference}`}
          strokeDashoffset={0}
          strokeLinecap="round"
          rotation="135"
          originX={size / 2}
          originY={size / 2}
        />
        <AnimatedCircle
          stroke={theme.colors.textPrimary}
          fill="none"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          strokeDasharray={`${arcLength} ${circumference}`}
          animatedProps={animatedProps}
          strokeLinecap="round"
          rotation="135"
          originX={size / 2}
          originY={size / 2}
        />
      </Svg>
      <View style={styles.ringInner}>
        <Text style={styles.ringValue}>{current}</Text>
        <Text style={styles.ringLabel}>DONE</Text>
      </View>
    </View>
  );
};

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
  } = useAppContext();
  const router = useRouter();
  const today = startOfDay(new Date());
  const todayKey = getWeekKey(today);
  const todayIndex = getDayIndex(today);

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

  const completedHabitsCount = useMemo(
    () => habits.filter((habit) => isHabitCompleteOnDate(habit, today)).length,
    [habits, today],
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
            {/* Progress Master Card */}
            <Animated.View
              entering={FadeInDown.duration(400)}
              style={styles.progressCard}
            >
              <View style={styles.progressTopRow}>
                <View style={styles.progressIconBox}>
                  <BarChart2
                    size={16}
                    color={theme.colors.surface}
                    strokeWidth={3}
                  />
                </View>
                <Text style={styles.progressTitle}>YOUR PROGRESS</Text>
              </View>

              <View style={styles.progressBodyRow}>
                <View style={styles.progressLeft}>
                  <Text style={styles.progressPercent}>
                    {productivityScore}
                    <Text style={styles.progressPercentSymbol}>%</Text>
                  </Text>
                  <View style={styles.progressDateBox}>
                    <Text style={styles.progressDateText}>
                      {today
                        .toLocaleDateString("en-US", {
                          day: "numeric",
                          month: "short",
                        })
                        .toUpperCase()}
                    </Text>
                  </View>
                </View>

                <ProgressRing
                  progress={
                    habits.length > 0 ? completedHabitsCount / habits.length : 0
                  }
                  total={habits.length}
                  current={completedHabitsCount}
                />
              </View>
            </Animated.View>

            {/* Stats Row */}
            <Animated.View
              entering={FadeInDown.duration(400).delay(100)}
              style={styles.statsRow}
            >
              <View style={styles.statCard}>
                <View style={styles.statHeader}>
                  <Text style={styles.statLabel}>DAY STREAK</Text>
                  <View
                    style={[
                      styles.statIconWrapper,
                      { backgroundColor: theme.colors.accent },
                    ]}
                  >
                    <Flame
                      size={12}
                      color={theme.colors.surface}
                      strokeWidth={3}
                    />
                  </View>
                </View>
                <Text style={styles.statValue}>{dailyStreak}</Text>
                <View style={styles.statFooter}>
                  <TrendingUp
                    size={12}
                    color={theme.colors.textPrimary}
                    strokeWidth={3}
                  />
                  <Text style={styles.statFooterText}>ON FIRE</Text>
                </View>
              </View>

              <View style={styles.statCard}>
                <View style={styles.statHeader}>
                  <Text style={styles.statLabel}>OPEN TASKS</Text>
                  <View
                    style={[
                      styles.statIconWrapper,
                      { backgroundColor: theme.colors.primary },
                    ]}
                  >
                    <CheckSquare
                      size={12}
                      color={theme.colors.textPrimary}
                      strokeWidth={3}
                    />
                  </View>
                </View>
                <Text style={styles.statValue}>{allPendingTasks.length}</Text>
                <View style={styles.statFooter}>
                  <Activity
                    size={12}
                    color={theme.colors.textPrimary}
                    strokeWidth={3}
                  />
                  <Text style={styles.statFooterText}>ACTION NEEDED</Text>
                </View>
              </View>
            </Animated.View>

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
                      today={today}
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

                  return (
                    <Animated.View
                      key={widget.id}
                      entering={FadeInDown.duration(400).delay(
                        200 + wIdx * 100,
                      )}
                      style={styles.taskListContainer}
                    >
                      <View style={styles.taskHeaderRow}>
                        <Text style={styles.taskWidgetTitle}>
                          {widget.title.toUpperCase()}
                        </Text>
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
    backgroundColor: theme.colors.primary,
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
    backgroundColor: theme.colors.textPrimary,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  progressTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  progressBodyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  progressLeft: {
    justifyContent: "center",
  },
  progressPercent: {
    fontSize: 42,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -2,
    lineHeight: 46,
  },
  progressPercentSymbol: {
    fontSize: 24,
    fontWeight: "900",
  },
  progressDateBox: {
    marginTop: 4,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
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
  ringContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  ringInner: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  ringValue: {
    fontSize: 20,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -1,
  },
  ringLabel: {
    fontSize: 9,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    opacity: 0.8,
    letterSpacing: 0.5,
  },

  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
    borderRadius: 14,
    padding: 12,
  },
  statHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textSecondary,
    letterSpacing: 0.5,
  },
  statIconWrapper: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: {
    fontSize: 28,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    marginBottom: 6,
    letterSpacing: -1,
  },
  statFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  statFooterText: {
    fontSize: 9,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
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
  },
  taskHeaderRow: {
    marginBottom: 6,
  },
  taskWidgetTitle: {
    fontSize: 13,
    fontWeight: "900",
    color: theme.colors.textSecondary,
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
    backgroundColor: theme.colors.surfaceMuted,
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
    borderStyle: "dashed",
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
});
