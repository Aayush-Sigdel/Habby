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
  interpolate,
  Extrapolation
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
  CheckSquare,
  Flame,
  Zap,
  TrendingUp,
  LayoutGrid,
  Calendar,
  CheckCircle2,
  Trophy,
  Activity,
  BarChart2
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

const STREAK_FIRE_ANIMATION = require("../../assets/animations/fire.json");

const WEEKDAY_SHORT = ["M", "T", "W", "T", "F", "S", "S"];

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

const calculatePerfectDaysEver = (habits) => {
  if (!habits.length) return 0;
  
  let perfectDays = 0;
  const today = startOfDay(new Date());
  
  for (let i = 0; i < 30; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    if (habits.every((habit) => isHabitCompleteOnDate(habit, d))) {
      perfectDays++;
    }
  }
  return perfectDays;
};

const DynamicFire = ({ streak }) => {
  // Fire grows based on streak. Caps visually at 14 days for the scaling logic.
  const scaleValue = useSharedValue(0);

  useEffect(() => {
    // Base scale is 0.7. Every day adds 0.05. Caps at 1.4 scale.
    const targetScale = Math.min(0.6 + (streak * 0.08), 1.5);
    scaleValue.value = withTiming(streak > 0 ? targetScale : 0, { duration: 1000, easing: Easing.elastic(1.2) });
  }, [streak]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { scale: scaleValue.value },
        // Add a slight vertical offset so it grows "upwards" from the bottom
        { translateY: interpolate(scaleValue.value, [0.6, 1.5], [10, -5], Extrapolation.CLAMP) }
      ],
      opacity: scaleValue.value > 0 ? 1 : 0
    };
  });

  return (
    <Animated.View style={[styles.dynamicFireContainer, animatedStyle]}>
      <LottieView source={STREAK_FIRE_ANIMATION} style={styles.dynamicFireAnim} autoPlay loop speed={1 + (streak * 0.05)} />
    </Animated.View>
  );
};

const ProgressBar = ({ current, total }) => {
  const pct = total > 0 ? (current / total) * 100 : 0;
  const widthVal = useSharedValue(0);

  useEffect(() => {
    widthVal.value = withTiming(pct, { duration: 800, easing: Easing.out(Easing.exp) });
  }, [pct]);

  const style = useAnimatedStyle(() => ({
    width: `${widthVal.value}%`
  }));

  return (
    <View style={styles.healthBarTrack}>
      <Animated.View style={[styles.healthBarFill, style]} />
    </View>
  );
};

const HabitRow = ({ habit, onAction, today, index }) => {
  const habitType = habit.habitType || "check";
  const accentColor = habit.color || theme.colors.primary;
  const Icon = habit.icon || Flower2;
  const counterCount = getCounterCountForDate(habit, today);
  const counterTarget = habit.counterTarget || 1;
  const counterProgress = Math.min((counterCount / counterTarget) * 100, 100);
  
  const isCompleted = isHabitCompleteOnDate(habit, today);
  
  return (
    <Animated.View 
      entering={FadeInDown.duration(300).delay(index * 50)} 
      style={[
        styles.habitRowItem, 
        isCompleted && styles.habitRowItemDone,
        { borderColor: theme.colors.textPrimary }
      ]}
    >
      <View style={[styles.habitRowIconWrap, { backgroundColor: isCompleted ? theme.colors.surfaceMuted : accentColor }]}>
        <Icon size={24} color={isCompleted ? theme.colors.textSecondary : theme.colors.textPrimary} strokeWidth={3} />
      </View>

      <View style={styles.habitRowBody}>
        <Text style={[styles.habitRowTitle, isCompleted && styles.habitRowTitleDone]} numberOfLines={1}>
          {habit.title.toUpperCase()}
        </Text>
        <View style={styles.habitRowTags}>
           {habitType === 'timer' && (
             <View style={styles.tagPill}>
               <Timer size={12} color={theme.colors.textPrimary} strokeWidth={3}/>
               <Text style={styles.tagText}>{formatDuration(habit.timerHours, habit.timerMinutes)}</Text>
             </View>
           )}
           {habitType === 'counter' && (
             <View style={styles.tagPill}>
               <Target size={12} color={theme.colors.textPrimary} strokeWidth={3}/>
               <Text style={styles.tagText}>{counterCount} / {counterTarget}</Text>
             </View>
           )}
           {habitType === 'check' && (
             <View style={styles.tagPill}>
               <CheckSquare size={12} color={theme.colors.textPrimary} strokeWidth={3}/>
               <Text style={styles.tagText}>DAILY</Text>
             </View>
           )}
        </View>
      </View>

      <TouchableOpacity 
        style={[
          styles.habitRowAction, 
          isCompleted ? styles.habitRowActionDone : { backgroundColor: theme.colors.textPrimary }
        ]}
        activeOpacity={0.8}
        onPress={() => onAction(habit)}
      >
        {isCompleted ? (
          <Check size={24} color={theme.colors.textSecondary} strokeWidth={4} />
        ) : habitType === 'counter' ? (
          <Plus size={24} color={theme.colors.surface} strokeWidth={4} />
        ) : habitType === 'timer' ? (
          <Timer size={24} color={theme.colors.surface} strokeWidth={3} />
        ) : (
          <Check size={24} color={theme.colors.surface} strokeWidth={4} />
        )}
      </TouchableOpacity>
      
      {habitType === 'counter' && !isCompleted && (
        <View style={styles.habitRowBarBg}>
           <View style={[styles.habitRowBarFill, { backgroundColor: accentColor, width: `${counterProgress}%` }]} />
        </View>
      )}
    </Animated.View>
  );
};

export default function HomeScreen() {
  const { habits, setHabits, widgets, setWidgets, homePreferences, activeTimer } = useAppContext();
  const router = useRouter();
  const today = startOfDay(new Date());
  const todayKey = getWeekKey(today);
  const todayIndex = getDayIndex(today);

  const listWidgets = useMemo(() => widgets.filter((widget) => widget.type === "list"), [widgets]);

  const pinnedWidget = useMemo(() => {
    return listWidgets.find((widget) => widget.id === homePreferences?.pinnedTaskWidgetId) || listWidgets[0] || null;
  }, [homePreferences?.pinnedTaskWidgetId, listWidgets]);

  const pinnedTasks = pinnedWidget?.items || [];
  const pendingPinnedTasks = useMemo(() => pinnedTasks.filter((item) => !item.completed), [pinnedTasks]);
  const completedPinnedTasks = pinnedTasks.length - pendingPinnedTasks.length;

  const completedHabitsCount = useMemo(() => habits.filter((habit) => isHabitCompleteOnDate(habit, today)).length, [habits, today]);
  const dailyStreak = useMemo(() => calculateDailyStreak(habits, today), [habits, today]);
  const perfectDaysEver = useMemo(() => calculatePerfectDaysEver(habits), [habits]);

  const totalTasksEver = useMemo(() => {
    return listWidgets.reduce((acc, widget) => acc + (widget.items?.length || 0), 0);
  }, [listWidgets]);

  const completedTasksEver = useMemo(() => {
    return listWidgets.reduce((acc, widget) => acc + (widget.items?.filter(i => i.completed)?.length || 0), 0);
  }, [listWidgets]);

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

  const productivityScore = useMemo(() => {
    if (habits.length === 0 && !pinnedWidget) return 0;
    let score = 0;
    if (habits.length > 0) {
      score += (completedHabitsCount / habits.length) * 70;
    } else {
      score += 35;
    }
    if (pinnedTasks.length > 0) {
      score += (completedPinnedTasks / pinnedTasks.length) * 30;
    } else if (pinnedWidget && pinnedTasks.length === 0) {
      score += 30;
    }
    return Math.min(Math.round(score), 100);
  }, [completedHabitsCount, habits.length, completedPinnedTasks, pinnedTasks.length, pinnedWidget]);

  const openSettings = useCallback(() => {
    haptics.selection();
    router.push("/settings");
  }, [router]);

  const openPlanner = useCallback(() => {
    haptics.selection();
    router.push("/(main)/habbit");
  }, [router]);

  const handleHabitAction = useCallback((habit) => {
    const habitType = habit.habitType || "check";
    
    if (habitType === "timer") {
      haptics.medium();
      const targetMinutes = (habit.timerHours || 0) * 60 + (habit.timerMinutes || 25);
      const params = [
        `habitId=${habit.id}`,
        `targetMinutes=${targetMinutes}`,
        `habitTitle=${encodeURIComponent(habit.title)}`,
        habit.linkedRoutineName ? `routineName=${encodeURIComponent(habit.linkedRoutineName)}` : "",
      ].filter(Boolean).join("&");
      router.push(`/(main)/focus?${params}`);
      return;
    }

    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

    if (habitType === "counter") {
      let completedNow = false;
      setHabits((prev) => prev.map((h) => {
        if (h.id !== habit.id) return h;
        const target = h.counterTarget || 1;
        const current = h.counters?.[todayKey]?.[todayIndex] || 0;
        const nextCount = Math.min(target, current + 1);
        const checkedDays = h.checkedDays?.[todayKey] || [];
        const nextCheckedDays = nextCount >= target && !checkedDays.includes(todayIndex) ? [...checkedDays, todayIndex] : checkedDays;
        
        if (nextCount >= target && current < target) completedNow = true;
        
        return {
          ...h,
          counters: { ...h.counters, [todayKey]: { ...(h.counters?.[todayKey] || {}), [todayIndex]: nextCount } },
          checkedDays: { ...h.checkedDays, [todayKey]: nextCheckedDays },
        };
      }));
      if (completedNow) haptics.success(); else haptics.selection();
    } else {
      haptics.success();
      setHabits((prev) => prev.map((h) => {
        if (h.id !== habit.id) return h;
        const checkedDays = h.checkedDays?.[todayKey] || [];
        if (checkedDays.includes(todayIndex)) return h;
        return { ...h, checkedDays: { ...h.checkedDays, [todayKey]: [...checkedDays, todayIndex] } };
      }));
    }
  }, [router, setHabits, todayIndex, todayKey]);

  const handleTogglePinnedTask = useCallback((taskId) => {
    if (!pinnedWidget?.id) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    let markedComplete = false;
    setWidgets((prev) => prev.map((widget) => {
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
    }));
    if (markedComplete) haptics.success(); else haptics.selection();
  }, [pinnedWidget?.id, setWidgets]);

  const sortedHabits = useMemo(() => {
    const incomplete = habits.filter(h => !isHabitCompleteOnDate(h, today));
    const complete = habits.filter(h => isHabitCompleteOnDate(h, today));
    return [...incomplete, ...complete];
  }, [habits, today]);

  const activeTimerPill = activeTimer ? (
    <Animated.View entering={FadeInDown.duration(300)} style={styles.activeTimerBar}>
      <View style={styles.activeTimerLeft}>
        <Timer size={24} color={theme.colors.textPrimary} strokeWidth={3} />
        <Text style={styles.activeTimerText}>ACTIVE FOCUS</Text>
      </View>
      <Text style={styles.activeTimerClock}>
        {`${Math.floor(activeTimer.remainingSeconds / 60)}:${String(activeTimer.remainingSeconds % 60).padStart(2, "0")}`}
      </Text>
    </Animated.View>
  ) : null;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        {/* Giant Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerGreeting}>TODAY</Text>
            <View style={styles.headerDateBox}>
              <Text style={styles.headerDateText}>
                {today.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()}
              </Text>
            </View>
          </View>
          <TouchableOpacity onPress={openSettings} style={styles.headerButton} activeOpacity={0.8}>
            <Settings size={24} color={theme.colors.textPrimary} strokeWidth={3} />
          </TouchableOpacity>
        </View>

        {/* --- ULTIMATE DASHBOARD BOARD --- */}
        <Animated.View entering={FadeInDown.duration(400)} style={styles.masterBoard}>
          
          {/* Top Strip: System Status & Power */}
          <View style={styles.boardHeaderStrip}>
            <View style={styles.boardHeaderLeft}>
               <Activity size={16} color={theme.colors.surface} strokeWidth={3} />
               <Text style={styles.boardHeaderText}>WEEKLY OVERVIEW</Text>
            </View>
            <View style={styles.powerScoreBadge}>
               <Zap size={12} color={theme.colors.textPrimary} strokeWidth={3} />
               <Text style={styles.powerScoreText}>{productivityScore} SCORE</Text>
            </View>
          </View>

          {/* Middle Section: Big Stats */}
          <View style={styles.boardMiddleRow}>
            
            {/* Completion Block */}
            <View style={styles.completionBlock}>
              <View style={styles.completionHeader}>
                <Target size={14} color={theme.colors.textSecondary} strokeWidth={3} />
                <Text style={styles.completionLabel}>DAILY HABITS</Text>
              </View>
              <View style={styles.completionValues}>
                <Text style={styles.completionHuge}>{completedHabitsCount}</Text>
                <Text style={styles.completionDivider}>/</Text>
                <Text style={styles.completionSmall}>{habits.length}</Text>
              </View>
              <ProgressBar current={completedHabitsCount} total={habits.length} />
            </View>

            <View style={styles.verticalDivider} />

            {/* Streak & Tasks Mini Stack */}
            <View style={styles.miniStatsStack}>
              <View style={styles.miniStatItem}>
                <View style={[styles.miniStatIcon, { backgroundColor: theme.colors.accent, overflow: 'hidden' }]}>
                  {dailyStreak > 0 ? (
                    <DynamicFire streak={dailyStreak} />
                  ) : (
                    <Flame size={20} color={theme.colors.surface} strokeWidth={3} />
                  )}
                </View>
                <View style={styles.miniStatCopy}>
                  <Text style={styles.miniStatValue}>{dailyStreak}</Text>
                  <Text style={styles.miniStatLabel}>DAY STREAK</Text>
                </View>
              </View>
              
              <View style={styles.miniStatDivider} />

              <View style={styles.miniStatItem}>
                <View style={[styles.miniStatIcon, { backgroundColor: theme.colors.primary }]}>
                   <CheckSquare size={20} color={theme.colors.textPrimary} strokeWidth={3} />
                </View>
                <View style={styles.miniStatCopy}>
                  <Text style={styles.miniStatValue}>{pendingPinnedTasks.length}</Text>
                  <Text style={styles.miniStatLabel}>OPEN TASKS</Text>
                </View>
              </View>
            </View>

          </View>

          <View style={styles.horizontalDivider} />

          {/* Row 2: Analytics Grid */}
          <View style={styles.analyticsRow}>
            
            <View style={styles.analyticsMatrix}>
               <View style={styles.analyticsMatrixHeader}>
                 <BarChart2 size={14} color={theme.colors.textSecondary} strokeWidth={3} />
                 <Text style={styles.analyticsMatrixLabel}>7-DAY PULSE</Text>
               </View>

               <View style={styles.weekGraph}>
                 {weekProgress.map((day) => (
                   <View key={day.key} style={styles.weekCol}>
                     <View style={styles.weekBarTrack}>
                       <View 
                         style={[
                           styles.weekBarFill, 
                           { height: `${Math.max(day.ratio * 100, 15)}%` },
                           day.isPerfect ? { backgroundColor: theme.colors.accent } :
                           day.ratio > 0 ? { backgroundColor: theme.colors.primary } :
                           { backgroundColor: theme.colors.surfaceMuted }
                         ]} 
                       />
                     </View>
                     <Text style={[styles.weekDayLabel, day.isToday && styles.weekDayLabelActive]}>{day.label}</Text>
                   </View>
                 ))}
               </View>
            </View>

          </View>

          {/* Bottom Strip: Lifetime Tally */}
          <View style={styles.boardFooterStrip}>
             <View style={styles.footerStat}>
                <Trophy size={14} color={theme.colors.textSecondary} strokeWidth={3} />
                <Text style={styles.footerStatText}>
                  {perfectDaysEver} PERFECT DAYS
                </Text>
             </View>
             
             <View style={styles.footerDivider} />
             
             <View style={styles.footerStat}>
                <CheckCircle2 size={14} color={theme.colors.textSecondary} strokeWidth={3} />
                <Text style={styles.footerStatText}>
                  {completedTasksEver} TASKS DONE
                </Text>
             </View>
          </View>
          
        </Animated.View>

        {activeTimerPill}

        {/* Bold Habit List */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>HABITS BOARD</Text>
            <TouchableOpacity onPress={openPlanner} activeOpacity={0.7} style={styles.manageBtn}>
              <Text style={styles.manageBtnText}>MANAGE</Text>
            </TouchableOpacity>
          </View>
          
          {!habits.length ? (
            <TouchableOpacity style={styles.emptyTape} onPress={openPlanner} activeOpacity={0.8}>
              <Text style={styles.emptyTapeTitle}>NO HABITS DEPLOYED</Text>
              <Text style={styles.emptyTapeSub}>TAP HERE TO INITIALIZE YOUR FIRST HABIT.</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.habitsStack}>
              {sortedHabits.map((habit, index) => (
                <HabitRow 
                  key={habit.id} 
                  habit={habit} 
                  onAction={handleHabitAction} 
                  today={today}
                  index={index}
                />
              ))}
            </View>
          )}
        </View>

        {/* Task Tape */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{pinnedWidget ? pinnedWidget.title.toUpperCase() : "PINNED TASKS"}</Text>
          </View>

          {!pinnedWidget || !pendingPinnedTasks.length ? (
            <TouchableOpacity style={styles.emptyTape} onPress={openPlanner} activeOpacity={0.8}>
              <Text style={styles.emptyTapeTitle}>ALL CLEAR</Text>
              <Text style={styles.emptyTapeSub}>NO PENDING TASKS IN THIS LIST.</Text>
            </TouchableOpacity>
          ) : (
            <Animated.View entering={FadeInDown.duration(400)} style={styles.taskTape}>
              <View style={styles.taskTapeHeader}>
                 <Text style={styles.taskTapeHeaderLabel}>STATUS: ACTIVE</Text>
                 <Text style={styles.taskTapeHeaderCount}>{completedPinnedTasks}/{pinnedTasks.length} DONE</Text>
              </View>
              {pendingPinnedTasks.slice(0, homePreferences?.maxPinnedTasks || 5).map((task, index) => (
                <TouchableOpacity 
                  key={task.id} 
                  style={[styles.taskItem, index !== 0 && styles.taskItemBorder]}
                  onPress={() => handleTogglePinnedTask(task.id)}
                  activeOpacity={0.7}
                >
                  <View style={styles.taskItemCheck}>
                    <Check size={16} color={theme.colors.surface} strokeWidth={4} />
                  </View>
                  <Text style={styles.taskItemText} numberOfLines={1}>{task.title.toUpperCase()}</Text>
                  <ChevronRight size={20} color={theme.colors.surface} strokeWidth={3} />
                </TouchableOpacity>
              ))}
              {pendingPinnedTasks.length > (homePreferences?.maxPinnedTasks || 5) && (
                <View style={styles.taskMoreRow}>
                  <Text style={styles.taskMoreText}>+ {pendingPinnedTasks.length - (homePreferences?.maxPinnedTasks || 5)} MORE SECURE IN VAULT</Text>
                </View>
              )}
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
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 16 : 48,
    paddingBottom: 120,
  },

  header: {
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
    borderBottomWidth: 4,
    borderColor: theme.colors.textPrimary,
    paddingBottom: 20,
  },
  headerGreeting: {
    fontSize: 42,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -1.5,
    lineHeight: 42,
  },
  headerDateBox: {
    backgroundColor: theme.colors.textPrimary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginTop: 6,
    transform: [{ rotate: '-1.5deg' }],
  },
  headerDateText: {
    color: theme.colors.surface,
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 1,
  },
  headerButton: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 6,
  },

  // --- Master Board ---
  masterBoard: {
    marginHorizontal: 16,
    backgroundColor: theme.colors.surface,
    borderWidth: 4,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 10,
    borderRadius: 12,
    marginBottom: 28,
    overflow: 'hidden',
  },
  boardHeaderStrip: {
    backgroundColor: theme.colors.textPrimary,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 4,
    borderColor: theme.colors.textPrimary,
  },
  boardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  boardHeaderText: {
    color: theme.colors.surface,
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
  powerScoreBadge: {
    backgroundColor: theme.colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  powerScoreText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.5,
  },

  boardMiddleRow: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceMuted,
  },
  completionBlock: {
    flex: 1.2,
    padding: 20,
    backgroundColor: theme.colors.surface,
  },
  completionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  completionLabel: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 1,
  },
  completionValues: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 12,
  },
  completionHuge: {
    fontSize: 56,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -3,
    lineHeight: 56,
  },
  completionDivider: {
    fontSize: 28,
    fontWeight: "900",
    color: theme.colors.textSecondary,
    marginHorizontal: 8,
  },
  completionSmall: {
    fontSize: 28,
    fontWeight: "900",
    color: theme.colors.textSecondary,
  },
  
  healthBarTrack: {
    height: 16,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 3,
    borderColor: theme.colors.textPrimary,
    borderRadius: 8,
    overflow: 'hidden',
  },
  healthBarFill: {
    height: '100%',
    backgroundColor: theme.colors.primary,
    borderRightWidth: 3,
    borderColor: theme.colors.textPrimary,
  },

  verticalDivider: {
    width: 4,
    backgroundColor: theme.colors.textPrimary,
  },

  miniStatsStack: {
    flex: 1,
    padding: 16,
    justifyContent: 'center',
    backgroundColor: theme.colors.surface,
  },
  miniStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  miniStatDivider: {
    height: 4,
    backgroundColor: theme.colors.textPrimary,
    marginVertical: 12,
  },
  miniStatIcon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dynamicFireContainer: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
  },
  dynamicFireAnim: {
    width: 48,
    height: 48,
  },
  miniStatCopy: {
    flex: 1,
  },
  miniStatValue: {
    fontSize: 20,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -1,
    lineHeight: 20,
    marginBottom: 2,
  },
  miniStatLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textSecondary,
    letterSpacing: 0.5,
  },

  horizontalDivider: {
    height: 3,
    backgroundColor: theme.colors.textPrimary,
  },

  // Analytics Row
  analyticsRow: {
    flexDirection: 'row',
    height: 140,
  },
  analyticsMatrix: {
    flex: 1,
    padding: 20,
    backgroundColor: theme.colors.surface,
  },
  analyticsMatrixHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  analyticsMatrixLabel: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 1,
  },
  weekGraph: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  weekCol: {
    alignItems: 'center',
    gap: 8,
    width: '12%',
  },
  weekBarTrack: {
    width: '100%',
    height: 50,
    backgroundColor: theme.colors.surfaceMuted,
    justifyContent: 'flex-end',
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  weekBarFill: {
    width: '100%',
    backgroundColor: theme.colors.primary,
    borderTopWidth: 2.5,
    borderColor: theme.colors.textPrimary,
  },
  weekDayLabel: {
    fontSize: 11,
    fontWeight: "900",
    color: theme.colors.textSecondary,
  },
  weekDayLabelActive: {
    color: theme.colors.textPrimary,
  },

  boardFooterStrip: {
    backgroundColor: theme.colors.surfaceMuted,
    borderTopWidth: 3,
    borderColor: theme.colors.textPrimary,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },
  footerStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerDivider: {
    width: 2,
    height: 14,
    backgroundColor: theme.colors.textSecondary,
    opacity: 0.5,
  },
  footerStatText: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textSecondary,
    letterSpacing: 1,
  },


  activeTimerBar: {
    marginHorizontal: 16,
    backgroundColor: theme.colors.accent,
    borderWidth: 3,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 6,
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  activeTimerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  activeTimerText: {
    fontSize: 16,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 1,
  },
  activeTimerClock: {
    fontSize: 24,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    fontVariant: ["tabular-nums"],
  },

  sectionBlock: {
    paddingHorizontal: 16,
    marginBottom: 28,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 26,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -1,
  },
  manageBtn: {
    backgroundColor: theme.colors.textPrimary,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
    transform: [{ rotate: '2deg' }]
  },
  manageBtnText: {
    color: theme.colors.surface,
    fontWeight: "900",
    fontSize: 12,
    letterSpacing: 1,
  },

  emptyTape: {
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 3,
    borderColor: theme.colors.textPrimary,
    borderStyle: 'dashed',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  emptyTapeTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    marginBottom: 6,
    textAlign: 'center',
  },
  emptyTapeSub: {
    fontSize: 12,
    fontWeight: "800",
    color: theme.colors.textSecondary,
    textAlign: 'center',
  },

  habitsStack: {
    gap: 12,
  },
  habitRowItem: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderWidth: 3,
    borderBottomWidth: 6,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    gap: 14,
    overflow: 'hidden',
  },
  habitRowItemDone: {
    backgroundColor: theme.colors.surfaceMuted,
    borderColor: theme.colors.textSecondary,
    borderBottomWidth: 3,
    transform: [{ translateY: 3 }],
  },
  habitRowIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 12,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  habitRowBody: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  habitRowTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  habitRowTitleDone: {
    color: theme.colors.textSecondary,
    textDecorationLine: 'line-through',
  },
  habitRowTags: {
    flexDirection: 'row',
    gap: 6,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textPrimary,
  },
  habitRowAction: {
    width: 52,
    height: 52,
    borderRadius: 12,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  habitRowActionDone: {
    backgroundColor: 'transparent',
    borderColor: theme.colors.textSecondary,
    borderStyle: 'dashed',
  },
  habitRowBarBg: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: 'transparent',
  },
  habitRowBarFill: {
    height: '100%',
    borderTopRightRadius: 5,
    borderRightWidth: 2.5,
    borderColor: theme.colors.textPrimary,
  },

  taskTape: {
    backgroundColor: theme.colors.textPrimary,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: theme.colors.textPrimary,
    padding: 20,
    paddingBottom: 12,
  },
  taskTapeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 2.5,
    borderBottomColor: 'rgba(255,255,255,0.15)',
    paddingBottom: 12,
    marginBottom: 12,
  },
  taskTapeHeaderLabel: {
    color: theme.colors.accent,
    fontWeight: "900",
    fontSize: 11,
    letterSpacing: 1,
  },
  taskTapeHeaderCount: {
    color: theme.colors.surface,
    fontWeight: "900",
    fontSize: 11,
    letterSpacing: 1,
    opacity: 0.8,
  },
  taskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 12,
  },
  taskItemBorder: {
    borderTopWidth: 2.5,
    borderTopColor: 'rgba(255,255,255,0.1)',
    paddingTop: 12,
  },
  taskItemCheck: {
    width: 28,
    height: 28,
    borderWidth: 3,
    borderColor: theme.colors.surface,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskItemText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.surface,
    letterSpacing: 1,
  },
  taskMoreRow: {
    paddingVertical: 12,
    alignItems: 'center',
    borderTopWidth: 2.5,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  taskMoreText: {
    fontSize: 12,
    fontWeight: "900",
    color: theme.colors.surface,
    letterSpacing: 1,
  },

  footerSpacer: {
    height: 40,
  },
});
