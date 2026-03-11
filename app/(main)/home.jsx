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
  FadeInRight,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from "react-native-reanimated";
import LottieView from "lottie-react-native";
import {
  Check,
  ChevronRight,
  Flower2,
  ListChecks,
  Plus,
  Settings,
  Target,
  Timer,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { getWeekKey, useAppContext } from "../../contexts/AppContext";
import theme from "../../constants/theme";
import { haptics } from "../../utils/haptics";

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const WEEKDAY_SHORT = ["M", "T", "W", "T", "F", "S", "S"];
const MAX_TASK_PREVIEW = 4;
const STREAK_FIRE_ANIMATION = require("../../assets/animations/fire.json");

const startOfDay = (value) => {
  const date = new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
};

const getDayIndex = (date) => {
  const day = date.getDay();
  return day === 0 ? 6 : day - 1;
};

const isSameDay = (left, right) =>
  left.getFullYear() === right.getFullYear() &&
  left.getMonth() === right.getMonth() &&
  left.getDate() === right.getDate();

const pluralize = (count, label) =>
  `${count} ${label}${count === 1 ? "" : "s"}`;

const formatDuration = (hours = 0, minutes = 25) => {
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h`;
  return `${minutes}m`;
};

const withOpacity = (color, hexOpacity, fallback) => {
  if (typeof color === "string" && color.startsWith("#") && color.length === 7) {
    return `${color}${hexOpacity}`;
  }

  return fallback;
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

const getWeekDates = (referenceDate) => {
  const date = startOfDay(referenceDate);
  const mondayOffset = getDayIndex(date);
  const monday = new Date(date);
  monday.setDate(date.getDate() - mondayOffset);

  return Array.from({ length: 7 }, (_, index) => {
    const nextDate = new Date(monday);
    nextDate.setDate(monday.getDate() + index);
    return nextDate;
  });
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

const getHeroAnimationSource = (habitCount, remainingCount, streak) => {
  if (!habitCount) {
    return require("../../assets/animations/habits.json");
  }

  if (remainingCount === 0) {
    return require("../../assets/animations/trophy.json");
  }

  if (streak >= 3) {
    return require("../../assets/animations/trophy.json");
  }

  return require("../../assets/animations/habits.json");
};

const SectionHeader = ({ title, actionLabel, onPress }) => (
  <View style={styles.sectionHeader}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {actionLabel && onPress ? (
      <TouchableOpacity style={styles.sectionAction} onPress={onPress} activeOpacity={0.7}>
        <Text style={styles.sectionActionText}>{actionLabel}</Text>
        <ChevronRight size={14} color={theme.colors.textSecondary} strokeWidth={2.4} />
      </TouchableOpacity>
    ) : null}
  </View>
);

const SummaryCard = ({ icon: Icon, value, label, tint, delay = 0 }) => (
  <Animated.View entering={FadeInDown.duration(280).delay(delay)} style={styles.summaryCard}>
    <View style={[styles.summaryIconWrap, { backgroundColor: tint.bg }]}>
      <Icon size={16} color={tint.fg} strokeWidth={2.6} />
    </View>
    <Text style={styles.summaryValue}>{value}</Text>
    <Text style={styles.summaryLabel} numberOfLines={2}>
      {label}
    </Text>
  </Animated.View>
);

const AnimatedStreakCard = ({ streak, delay = 0 }) => {
  const flameScale = useSharedValue(1);
  const glowOpacity = useSharedValue(0.35);

  useEffect(() => {
    flameScale.value = withRepeat(
      withSequence(
        withTiming(1.18, { duration: 700, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.95, { duration: 700, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(0.65, { duration: 700, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.25, { duration: 700, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
  }, []);

  const flameStyle = useAnimatedStyle(() => ({
    transform: [{ scale: flameScale.value }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  return (
    <Animated.View entering={FadeInDown.duration(280).delay(delay)} style={styles.streakCard}>
      <Animated.View style={[styles.streakGlow, glowStyle]} />
      <Animated.View style={[styles.streakFlameWrap, flameStyle]}>
        <LottieView
          source={STREAK_FIRE_ANIMATION}
          autoPlay
          loop
          style={styles.streakFlameAnimation}
        />
      </Animated.View>
      <Text style={styles.streakValue}>{streak}d</Text>
      <Text style={styles.streakLabel}>Daily streak</Text>
    </Animated.View>
  );
};

const EmptyStateCard = ({ animationSource, title, description, actionLabel, onPress }) => (
  <View style={styles.emptyCard}>
    <LottieView source={animationSource} autoPlay loop style={styles.emptyAnimation} />
    <Text style={styles.emptyTitle}>{title}</Text>
    <Text style={styles.emptyDescription}>{description}</Text>
    {actionLabel && onPress ? (
      <TouchableOpacity style={styles.emptyAction} onPress={onPress} activeOpacity={0.8}>
        <Text style={styles.emptyActionText}>{actionLabel}</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

export default function HomeScreen() {
  const { habits, setHabits, widgets, setWidgets, homePreferences, activeTimer } = useAppContext();
  const router = useRouter();
  const today = startOfDay(new Date());
  const todayKey = getWeekKey(today);
  const todayIndex = getDayIndex(today);

  const listWidgets = useMemo(
    () => widgets.filter((widget) => widget.type === "list"),
    [widgets],
  );

  const pinnedWidget = useMemo(() => {
    return (
      listWidgets.find((widget) => widget.id === homePreferences?.pinnedTaskWidgetId) ||
      listWidgets[0] ||
      null
    );
  }, [homePreferences?.pinnedTaskWidgetId, listWidgets]);

  const pinnedTasks = pinnedWidget?.items || [];
  const pendingPinnedTasks = useMemo(
    () => pinnedTasks.filter((item) => !item.completed),
    [pinnedTasks],
  );

  const previewTasks = pendingPinnedTasks.slice(0, MAX_TASK_PREVIEW);
  const completedPinnedTasks = pinnedTasks.length - pendingPinnedTasks.length;

  const completedHabitsCount = useMemo(
    () => habits.filter((habit) => isHabitCompleteOnDate(habit, today)).length,
    [habits, today],
  );

  const remainingHabits = useMemo(
    () => habits.filter((habit) => !isHabitCompleteOnDate(habit, today)),
    [habits, today],
  );

  const dailyStreak = useMemo(
    () => calculateDailyStreak(habits, today),
    [habits, today],
  );

  const weekProgress = useMemo(() => {
    return getWeekDates(today).map((date, index) => {
      const done = habits.filter((habit) => isHabitCompleteOnDate(habit, date)).length;
      const total = habits.length;

      return {
        key: `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`,
        label: WEEKDAY_SHORT[index],
        done,
        total,
        ratio: total ? done / total : 0,
        isToday: isSameDay(date, today),
        isPerfect: total > 0 && done === total,
      };
    });
  }, [habits, today]);

  const perfectDaysThisWeek = weekProgress.filter((day) => day.isPerfect).length;

  const heroTitle = !habits.length
    ? "Build your first rhythm"
    : remainingHabits.length === 0
      ? "Everything is cleared"
      : `${remainingHabits.length} ${remainingHabits.length === 1 ? "habit" : "habits"} left`;

  const heroSubtitle = !habits.length
    ? "Add habits and a task widget to turn Home into your daily board."
    : remainingHabits.length === 0
      ? "Today is done. Keep the streak alive again tomorrow."
      : pinnedWidget && pendingPinnedTasks.length > 0
        ? `${pluralize(pendingPinnedTasks.length, "task")} waiting in ${pinnedWidget.title}.`
        : "Finish the remaining habits and lock in the streak.";

  const heroAnimationSource = useMemo(
    () => getHeroAnimationSource(habits.length, remainingHabits.length, dailyStreak),
    [habits.length, remainingHabits.length, dailyStreak],
  );

  const openSettings = useCallback(() => {
    haptics.selection();
    router.push("/settings");
  }, [router]);

  const openPlanner = useCallback(() => {
    haptics.selection();
    router.push("/(main)/habbit");
  }, [router]);

  const handleCheckHabitDone = useCallback(
    (habitId) => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      haptics.success();

      setHabits((prev) =>
        prev.map((habit) => {
          if (habit.id !== habitId) return habit;

          const checkedDays = habit.checkedDays?.[todayKey] || [];
          if (checkedDays.includes(todayIndex)) return habit;

          return {
            ...habit,
            checkedDays: {
              ...habit.checkedDays,
              [todayKey]: [...checkedDays, todayIndex],
            },
          };
        }),
      );
    },
    [setHabits, todayIndex, todayKey],
  );

  const handleCounterIncrement = useCallback(
    (habitId) => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

      let completedNow = false;

      setHabits((prev) =>
        prev.map((habit) => {
          if (habit.id !== habitId) return habit;

          const target = habit.counterTarget || 1;
          const current = habit.counters?.[todayKey]?.[todayIndex] || 0;
          const nextCount = Math.min(target, current + 1);
          const checkedDays = habit.checkedDays?.[todayKey] || [];
          const nextCheckedDays =
            nextCount >= target && !checkedDays.includes(todayIndex)
              ? [...checkedDays, todayIndex]
              : checkedDays;

          if (nextCount >= target && current < target) {
            completedNow = true;
          }

          return {
            ...habit,
            counters: {
              ...habit.counters,
              [todayKey]: {
                ...(habit.counters?.[todayKey] || {}),
                [todayIndex]: nextCount,
              },
            },
            checkedDays: {
              ...habit.checkedDays,
              [todayKey]: nextCheckedDays,
            },
          };
        }),
      );

      if (completedNow) haptics.success();
      else haptics.selection();
    },
    [setHabits, todayIndex, todayKey],
  );

  const handleStartTimerHabit = useCallback(
    (habit) => {
      haptics.medium();

      const targetMinutes = (habit.timerHours || 0) * 60 + (habit.timerMinutes || 25);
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
    },
    [router],
  );

  const handleTogglePinnedTask = useCallback(
    (taskId) => {
      if (!pinnedWidget?.id) return;

      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

      let markedComplete = false;

      setWidgets((prev) =>
        prev.map((widget) => {
          if (widget.id !== pinnedWidget.id) return widget;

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
    [pinnedWidget?.id, setWidgets],
  );

  const formattedDate = `${DAY_NAMES[today.getDay()]}, ${MONTH_NAMES[today.getMonth()]} ${today.getDate()}`;
  const timerLabel = activeTimer
    ? `${Math.floor(activeTimer.remainingSeconds / 60)}:${String(
        activeTimer.remainingSeconds % 60,
      ).padStart(2, "0")}`
    : null;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.headerLabel}>Home</Text>
            <Text style={styles.headerDate}>{formattedDate}</Text>
          </View>
          <TouchableOpacity
            onPress={openSettings}
            style={styles.headerButton}
            activeOpacity={0.8}
            hitSlop={10}
          >
            <Settings size={20} color={theme.colors.textPrimary} strokeWidth={2} />
          </TouchableOpacity>
        </View>

        <Animated.View entering={FadeInDown.duration(320)} style={styles.heroCard}>
          <View style={styles.heroGlowPrimary} />
          <View style={styles.heroGlowAccent} />

          <View style={styles.heroTopRow}>
            <View style={styles.heroCopy}>
              <Text style={styles.heroEyebrow}>Daily board</Text>
              <Text style={styles.heroTitle}>{heroTitle}</Text>
              <Text style={styles.heroSubtitle}>{heroSubtitle}</Text>
            </View>

            <Animated.View entering={FadeInRight.duration(360).delay(120)} style={styles.heroAnimationWrap}>
              <LottieView
                source={heroAnimationSource}
                autoPlay
                loop
                style={styles.heroAnimation}
              />
            </Animated.View>
          </View>

          <View style={styles.heroFooter}>
            <TouchableOpacity style={styles.heroAction} onPress={openPlanner} activeOpacity={0.82}>
              <Text style={styles.heroActionText}>Open planner</Text>
              <ChevronRight size={14} color={theme.colors.textInverse} strokeWidth={2.5} />
            </TouchableOpacity>

            {activeTimer ? (
              <View style={styles.timerPill}>
                <Timer size={14} color={theme.colors.textInverse} strokeWidth={2.4} />
                <Text style={styles.timerPillText}>{timerLabel}</Text>
              </View>
            ) : null}
          </View>
        </Animated.View>

        <View style={styles.summaryRow}>
          <AnimatedStreakCard streak={dailyStreak} delay={40} />
          <SummaryCard
            icon={Target}
            value={habits.length ? `${completedHabitsCount}/${habits.length}` : "0/0"}
            label="Habits done"
            tint={{ fg: theme.colors.primary, bg: theme.colors.primaryBg }}
            delay={90}
          />
          <SummaryCard
            icon={ListChecks}
            value={`${pendingPinnedTasks.length}`}
            label="Open tasks"
            tint={{ fg: theme.colors.secondary, bg: theme.colors.surfaceMuted }}
            delay={140}
          />
        </View>

        <Animated.View entering={FadeInDown.duration(320).delay(100)} style={styles.panelCard}>
          <View style={styles.panelHeader}>
            <View>
              <Text style={styles.panelEyebrow}>This week</Text>
              <Text style={styles.panelTitle}>Consistency pulse</Text>
            </View>
            <Text style={styles.panelMeta}>{perfectDaysThisWeek}/7 perfect</Text>
          </View>

          {habits.length === 0 ? (
            <Text style={styles.panelHint}>Add habits to start tracking a real streak.</Text>
          ) : (
            <View style={styles.weekRow}>
              {weekProgress.map((day) => {
                const fillHeight = day.ratio === 0 ? "10%" : `${Math.max(day.ratio * 100, 22)}%`;

                return (
                  <View key={day.key} style={styles.weekCell}>
                    <Text style={[styles.weekLabel, day.isToday && styles.weekLabelActive]}>
                      {day.label}
                    </Text>
                    <View style={[styles.weekTrack, day.isToday && styles.weekTrackActive]}>
                      <View
                        style={[
                          styles.weekFill,
                          {
                            height: fillHeight,
                            backgroundColor: day.isPerfect ? theme.colors.accent : theme.colors.primary,
                          },
                        ]}
                      />
                    </View>
                    <Text style={[styles.weekCount, day.isToday && styles.weekCountActive]}>
                      {day.done}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </Animated.View>

        <View style={styles.sectionBlock}>
          <SectionHeader title="Remaining Habits" actionLabel="Manage" onPress={openPlanner} />

          {!habits.length ? (
            <Animated.View entering={FadeInDown.duration(260)}>
              <EmptyStateCard
                animationSource={require("../../assets/animations/habits.json")}
                title="No habits yet"
                description="Create a few habits first. Home will keep the unfinished ones front and center."
                actionLabel="Open planner"
                onPress={openPlanner}
              />
            </Animated.View>
          ) : remainingHabits.length === 0 ? (
            <Animated.View entering={FadeInDown.duration(260)}>
              <EmptyStateCard
                animationSource={require("../../assets/animations/trophy.json")}
                title="All habits cleared"
                description="You closed every habit planned for today."
              />
            </Animated.View>
          ) : (
            remainingHabits.map((habit, index) => {
              const habitType = habit.habitType || "check";
              const accentColor = habit.color || theme.colors.primary;
              const accentTint = withOpacity(accentColor, "18", theme.colors.primaryBg);
              const accentBorder = withOpacity(accentColor, "30", theme.colors.borderLight);
              const Icon = habit.icon || Flower2;
              const counterCount = getCounterCountForDate(habit, today);
              const counterTarget = habit.counterTarget || 1;
              const counterProgress = Math.min((counterCount / counterTarget) * 100, 100);
              const actionLabel =
                habitType === "timer"
                  ? "Start"
                  : habitType === "counter"
                    ? "+1"
                    : "Done";
              const metaText =
                habitType === "timer"
                  ? `${formatDuration(habit.timerHours || 0, habit.timerMinutes || 25)} focus`
                  : habitType === "counter"
                    ? `${counterCount}/${counterTarget} ${habit.counterUnit || "times"}`
                    : habit.subtitle || "Ready for today";
              const footnote =
                habitType === "timer"
                  ? habit.linkedRoutineName || "Launch a focus session"
                  : habitType === "counter"
                    ? `${Math.max(counterTarget - counterCount, 0)} left today`
                    : habit.subtitle || "Single check habit";

              return (
                <Animated.View
                  key={habit.id}
                  entering={FadeInDown.duration(260).delay(110 + index * 55)}
                  style={styles.habitCard}
                >
                  <View
                    style={[
                      styles.habitAccent,
                      { backgroundColor: accentColor },
                    ]}
                  />

                  <View style={styles.habitTopRow}>
                    <View style={[styles.habitIconWrap, { backgroundColor: accentTint, borderColor: accentBorder }]}>
                      <Icon size={18} color={accentColor} strokeWidth={2.2} />
                    </View>

                    <View style={styles.habitCopy}>
                      <Text style={styles.habitTitle} numberOfLines={1}>
                        {habit.title}
                      </Text>
                      <Text style={styles.habitMeta}>{metaText}</Text>
                    </View>

                    <View style={[styles.habitTypeBadge, { backgroundColor: accentTint }]}>
                      <Text style={[styles.habitTypeText, { color: accentColor }]}>
                        {habitType === "timer"
                          ? "Focus"
                          : habitType === "counter"
                            ? "Counter"
                            : "Check"}
                      </Text>
                    </View>
                  </View>

                  {habitType === "counter" ? (
                    <View style={styles.counterProgressWrap}>
                      <View style={styles.counterTrack}>
                        <View
                          style={[
                            styles.counterFill,
                            { width: `${counterProgress}%`, backgroundColor: accentColor },
                          ]}
                        />
                      </View>
                    </View>
                  ) : null}

                  <View style={styles.habitFooterRow}>
                    <Text style={styles.habitFootnote}>{footnote}</Text>

                    <TouchableOpacity
                      style={[styles.habitActionButton, { backgroundColor: accentColor }]}
                      activeOpacity={0.82}
                      onPress={() => {
                        if (habitType === "timer") handleStartTimerHabit(habit);
                        else if (habitType === "counter") handleCounterIncrement(habit.id);
                        else handleCheckHabitDone(habit.id);
                      }}
                    >
                      {habitType === "counter" ? (
                        <Plus size={14} color={theme.colors.textInverse} strokeWidth={3} />
                      ) : habitType === "timer" ? (
                        <Timer size={14} color={theme.colors.textInverse} strokeWidth={2.6} />
                      ) : (
                        <Check size={14} color={theme.colors.textInverse} strokeWidth={3} />
                      )}
                      <Text style={styles.habitActionText}>{actionLabel}</Text>
                    </TouchableOpacity>
                  </View>
                </Animated.View>
              );
            })
          )}
        </View>

        <View style={styles.sectionBlock}>
          <SectionHeader
            title={pinnedWidget ? pinnedWidget.title : "Pinned Tasks"}
            actionLabel={listWidgets.length ? "Settings" : "Planner"}
            onPress={listWidgets.length ? openSettings : openPlanner}
          />

          {!pinnedWidget ? (
            <Animated.View entering={FadeInDown.duration(260)}>
              <EmptyStateCard
                animationSource={require("../../assets/animations/Daily tasks.json")}
                title="No list widget yet"
                description="Create a task widget in the planner, then pin it from Settings for quick access here."
                actionLabel="Open planner"
                onPress={openPlanner}
              />
            </Animated.View>
          ) : previewTasks.length === 0 ? (
            <Animated.View entering={FadeInDown.duration(260)}>
              <EmptyStateCard
                animationSource={require("../../assets/animations/Daily tasks.json")}
                title={`${pinnedWidget.title} is clear`}
                description={
                  pinnedTasks.length
                    ? `All ${pinnedTasks.length} tasks from this widget are done.`
                    : "This widget is pinned, but it does not have any tasks yet."
                }
                actionLabel={pinnedTasks.length ? "Change widget" : "Open planner"}
                onPress={pinnedTasks.length ? openSettings : openPlanner}
              />
            </Animated.View>
          ) : (
            <Animated.View entering={FadeInDown.duration(260)} style={styles.taskPanel}>
              <View style={styles.taskPanelHeader}>
                <View>
                  <Text style={styles.panelEyebrow}>Pinned widget</Text>
                  <Text style={styles.panelTitle}>{pinnedWidget.title}</Text>
                </View>
                <Text style={styles.panelMeta}>{pendingPinnedTasks.length} open</Text>
              </View>

              <View style={styles.taskStatsRow}>
                <Text style={styles.taskStatsText}>{completedPinnedTasks} done</Text>
                <View style={styles.taskStatsDot} />
                <Text style={styles.taskStatsText}>{pinnedTasks.length} total</Text>
              </View>

              {previewTasks.map((task, index) => (
                <Animated.View
                  key={`${pinnedWidget.id}-${task.id}`}
                  entering={FadeInDown.duration(220).delay(70 + index * 45)}
                >
                  <TouchableOpacity
                    style={styles.taskRow}
                    activeOpacity={0.82}
                    onPress={() => handleTogglePinnedTask(task.id)}
                  >
                    <View style={styles.taskCheckWrap}>
                      <Check size={14} color={theme.colors.primary} strokeWidth={3} />
                    </View>
                    <View style={styles.taskCopy}>
                      <Text style={styles.taskTitle} numberOfLines={2}>
                        {task.title}
                      </Text>
                      <Text style={styles.taskSubtitle}>Tap to mark complete</Text>
                    </View>
                    <ChevronRight size={16} color={theme.colors.textSecondary} strokeWidth={2.2} />
                  </TouchableOpacity>
                </Animated.View>
              ))}

              {pendingPinnedTasks.length > MAX_TASK_PREVIEW ? (
                <View style={styles.moreTasksRow}>
                  <Text style={styles.moreTasksText}>
                    {pluralize(pendingPinnedTasks.length - MAX_TASK_PREVIEW, "more task")} waiting
                  </Text>
                </View>
              ) : null}
            </Animated.View>
          )}
        </View>

        <View style={styles.footerSpacer} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 14 : 56,
    paddingBottom: 132,
  },

  header: {
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  headerLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: theme.colors.textSecondary,
    letterSpacing: 0.3,
  },
  headerDate: {
    fontSize: 26,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    marginTop: 2,
    letterSpacing: -0.6,
  },
  headerButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 3,
  },

  heroCard: {
    marginHorizontal: 16,
    backgroundColor: theme.colors.secondary,
    borderRadius: 28,
    padding: 20,
    overflow: "hidden",
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 6,
  },
  heroGlowPrimary: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: "rgba(63, 193, 201, 0.25)",
    top: -40,
    right: -24,
  },
  heroGlowAccent: {
    position: "absolute",
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "rgba(252, 81, 133, 0.18)",
    bottom: -46,
    left: -30,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  heroCopy: {
    flex: 1,
    minWidth: 0,
  },
  heroEyebrow: {
    color: "rgba(255, 255, 255, 0.72)",
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1.1,
    marginBottom: 10,
  },
  heroTitle: {
    fontSize: 28,
    lineHeight: 32,
    fontWeight: "800",
    color: theme.colors.textInverse,
    letterSpacing: -0.8,
  },
  heroSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: "rgba(255, 255, 255, 0.78)",
    marginTop: 10,
    maxWidth: 220,
  },
  heroAnimationWrap: {
    width: 118,
    height: 118,
    alignItems: "center",
    justifyContent: "center",
  },
  heroAnimation: {
    width: 118,
    height: 118,
  },
  heroFooter: {
    marginTop: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  heroAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
  },
  heroActionText: {
    color: theme.colors.textInverse,
    fontSize: 13,
    fontWeight: "700",
  },
  timerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: "rgba(255, 255, 255, 0.14)",
  },
  timerPillText: {
    color: theme.colors.textInverse,
    fontSize: 13,
    fontWeight: "700",
  },

  summaryRow: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    marginTop: 14,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 16,
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2,
  },
  summaryIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    letterSpacing: -0.4,
  },
  summaryLabel: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "700",
    color: theme.colors.textSecondary,
    marginTop: 6,
  },

  streakCard: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 16,
    shadowColor: theme.colors.accent,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 3,
    overflow: "hidden",
  },
  streakGlow: {
    position: "absolute",
    top: -12,
    left: -12,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.colors.accent,
  },
  streakFlameWrap: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: theme.colors.accentBg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  streakFlameAnimation: {
    width: 52,
    height: 52,
  },
  streakValue: {
    fontSize: 20,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    letterSpacing: -0.4,
  },
  streakLabel: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "700",
    color: theme.colors.accent,
    marginTop: 6,
  },

  panelCard: {
    marginHorizontal: 16,
    marginTop: 16,
    backgroundColor: theme.colors.surface,
    borderRadius: 24,
    padding: 18,
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2,
  },
  panelHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  panelEyebrow: {
    fontSize: 12,
    fontWeight: "700",
    color: theme.colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.9,
    marginBottom: 4,
  },
  panelTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    letterSpacing: -0.3,
  },
  panelMeta: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.textSecondary,
  },
  panelHint: {
    marginTop: 14,
    fontSize: 13,
    lineHeight: 19,
    color: theme.colors.textSecondary,
  },
  weekRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 18,
  },
  weekCell: {
    alignItems: "center",
    flex: 1,
  },
  weekLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: theme.colors.textSecondary,
    marginBottom: 8,
  },
  weekLabelActive: {
    color: theme.colors.textPrimary,
  },
  weekTrack: {
    width: 24,
    height: 76,
    borderRadius: 12,
    backgroundColor: theme.colors.surfaceMuted,
    justifyContent: "flex-end",
    overflow: "hidden",
    padding: 3,
  },
  weekTrackActive: {
    backgroundColor: theme.colors.primaryBg,
  },
  weekFill: {
    width: "100%",
    borderRadius: 9,
  },
  weekCount: {
    marginTop: 8,
    fontSize: 11,
    fontWeight: "700",
    color: theme.colors.textSecondary,
  },
  weekCountActive: {
    color: theme.colors.textPrimary,
  },

  sectionBlock: {
    paddingHorizontal: 16,
    marginTop: 20,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    letterSpacing: -0.4,
  },
  sectionAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  sectionActionText: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.textSecondary,
  },

  emptyCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 22,
    alignItems: "center",
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2,
  },
  emptyAnimation: {
    width: 92,
    height: 92,
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    textAlign: "center",
  },
  emptyDescription: {
    fontSize: 13,
    lineHeight: 19,
    color: theme.colors.textSecondary,
    textAlign: "center",
    marginTop: 8,
    maxWidth: 280,
  },
  emptyAction: {
    marginTop: 14,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  emptyActionText: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.textInverse,
  },

  habitCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 24,
    padding: 16,
    marginBottom: 12,
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2,
    overflow: "hidden",
  },
  habitAccent: {
    position: "absolute",
    top: 16,
    left: 0,
    bottom: 16,
    width: 4,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
  },
  habitTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  habitIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  habitCopy: {
    flex: 1,
    minWidth: 0,
  },
  habitTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    letterSpacing: -0.2,
  },
  habitMeta: {
    fontSize: 12,
    fontWeight: "600",
    color: theme.colors.textSecondary,
    marginTop: 4,
  },
  habitTypeBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  habitTypeText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  counterProgressWrap: {
    marginTop: 14,
  },
  counterTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: theme.colors.surfaceMuted,
    overflow: "hidden",
  },
  counterFill: {
    height: "100%",
    borderRadius: 999,
  },
  habitFooterRow: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  habitFootnote: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: theme.colors.textSecondary,
  },
  habitActionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
  },
  habitActionText: {
    fontSize: 13,
    fontWeight: "800",
    color: theme.colors.textInverse,
  },

  taskPanel: {
    backgroundColor: theme.colors.surface,
    borderRadius: 24,
    padding: 18,
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2,
  },
  taskPanelHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  taskStatsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
    marginBottom: 8,
  },
  taskStatsText: {
    fontSize: 12,
    fontWeight: "700",
    color: theme.colors.textSecondary,
  },
  taskStatsDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.colors.border,
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: theme.colors.background,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginTop: 10,
  },
  taskCheckWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: theme.colors.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  taskCopy: {
    flex: 1,
    minWidth: 0,
  },
  taskTitle: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "700",
    color: theme.colors.textPrimary,
  },
  taskSubtitle: {
    fontSize: 11,
    fontWeight: "600",
    color: theme.colors.textSecondary,
    marginTop: 4,
  },
  moreTasksRow: {
    marginTop: 14,
    paddingTop: 2,
  },
  moreTasksText: {
    fontSize: 12,
    fontWeight: "700",
    color: theme.colors.textSecondary,
  },
  footerSpacer: {
    height: 12,
  },
});