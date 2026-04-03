import React, { useMemo, useState, useEffect } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  ActivityIndicator,
  Platform,
  LayoutAnimation,
  UIManager,
} from "react-native";
import { useRouter, Redirect } from "expo-router";
import {
  ChevronLeft,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  ArrowRight,
  TrendingUp,
  Target,
  Check,
  Zap,
  Flame,
  BarChart3,
  CalendarDays,
  Circle as CircleIcon,
  Calendar as CalendarGrid,
  ChevronRight,
  Activity,
  ListTodo,
} from "lucide-react-native";
import ScreenWrapper from "../components/Common/ScreenWrapper";
import { getWeekKey, useAppContext } from "../contexts/AppContext";
import { useSubscription } from "../contexts/SubscriptionContext";
import theme from "../constants/theme";
import { haptics } from "../utils/haptics";
import Animated, { FadeIn, FadeInDown, Layout } from "react-native-reanimated";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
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

const isHabitCompleteOnDate = (habit, date) => {
  const weekKey = getWeekKey(date);
  const dayIndex = getDayIndex(date);
  if (habit.checkedDays?.[weekKey]?.includes(dayIndex)) return true;
  if ((habit.habitType || "check") === "counter") {
    const count = habit.counters?.[weekKey]?.[dayIndex] || 0;
    return count >= (habit.counterTarget || 1);
  }
  return false;
};

const formatTime = (hour, minute) => {
  const h = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  const ampm = hour >= 12 ? "PM" : "AM";
  return `${h}:${minute.toString().padStart(2, "0")} ${ampm}`;
};

export default function CalendarScreen() {
  const router = useRouter();
  const { habits, widgets } = useAppContext();
  const { isProActive, loading } = useSubscription();
  
  const [viewType, setViewType] = useState("MONTHLY"); // DAILY, WEEKLY, MONTHLY
  const [selectedDate, setSelectedDate] = useState(startOfDay(new Date()));
  const today = startOfDay(new Date());

  const changeDate = (offset) => {
    haptics.selection();
    const newDate = new Date(selectedDate);
    if (viewType === "MONTHLY") {
      newDate.setMonth(newDate.getMonth() + offset);
    } else if (viewType === "WEEKLY") {
      newDate.setDate(newDate.getDate() + offset * 7);
    } else {
      newDate.setDate(newDate.getDate() + offset);
    }
    setSelectedDate(newDate);
  };

  const getDayStats = (date) => {
    if (!date) return null;
    const completedHabits = habits.filter((h) => isHabitCompleteOnDate(h, date));
    return {
      completed: completedHabits.length,
      total: habits.length,
      isFullyDone: habits.length > 0 && completedHabits.length === habits.length,
      hasProgress: completedHabits.length > 0,
      ratio: habits.length > 0 ? completedHabits.length / habits.length : 0,
    };
  };

  const monthDays = useMemo(() => {
    const year = selectedDate.getFullYear();
    const month = selectedDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const days = [];
    const firstDayOfWeek = (firstDay.getDay() + 6) % 7;
    for (let i = 0; i < firstDayOfWeek; i++) days.push(null);
    for (let i = 1; i <= lastDay.getDate(); i++) days.push(new Date(year, month, i));
    return days;
  }, [selectedDate]);

  const weeklyDays = useMemo(() => {
    const startOfWeek = new Date(selectedDate);
    const day = startOfWeek.getDay();
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
    startOfWeek.setDate(diff);
    
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      days.push(d);
    }
    return days;
  }, [selectedDate]);

  const handleTabChange = (type) => {
    haptics.soft();
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setViewType(type);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!isProActive) {
    return <Redirect href="/(onboarding)/paywall" />;
  }

  const renderHeader = () => (
    <>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ChevronLeft size={24} color={theme.colors.textPrimary} strokeWidth={3} />
        </TouchableOpacity>
        <View style={styles.headerTitleGroup}>
          <Text style={styles.headerTitle}>PROGRESS JOURNAL</Text>
          <Text style={styles.headerSubtitle}>TRACK YOUR ASCENSION</Text>
        </View>
        <View style={styles.headerIcon}>
          <BarChart3 size={24} color={theme.colors.textPrimary} strokeWidth={2.5} />
        </View>
      </View>
      <View style={styles.headerDivider} />
    </>
  );

  const renderTabs = () => (
    <View style={styles.tabsWrapper}>
      <View style={styles.tabsContainer}>
        {["DAILY", "WEEKLY", "MONTHLY"].map((type) => (
          <TouchableOpacity
            key={type}
            onPress={() => handleTabChange(type)}
            style={[styles.tab, viewType === type && styles.activeTab]}
          >
            <Text style={[styles.tabText, viewType === type && styles.activeTabText]}>{type}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderDateSelector = () => {
    let label = "";
    let subLabel = "";
    if (viewType === "MONTHLY") {
      label = selectedDate.toLocaleDateString("en-US", { month: "long" }).toUpperCase();
      subLabel = selectedDate.getFullYear();
    } else if (viewType === "WEEKLY") {
      const endOfWeek = new Date(weeklyDays[6]);
      label = `${weeklyDays[0].getDate()} - ${endOfWeek.getDate()}`;
      subLabel = endOfWeek.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
    } else {
      label = selectedDate.toLocaleDateString("en-US", { weekday: "short", day: "numeric" }).toUpperCase();
      subLabel = selectedDate.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
    }

    return (
      <View style={styles.dateSelector}>
        <TouchableOpacity onPress={() => changeDate(-1)} style={styles.navBtn}>
          <ChevronLeft size={20} color={theme.colors.textPrimary} strokeWidth={3} />
        </TouchableOpacity>
        <View style={styles.dateTitleContainer}>
          <Text style={styles.dateLabel}>{label}</Text>
          <Text style={styles.dateSubLabel}>{subLabel}</Text>
        </View>
        <TouchableOpacity onPress={() => changeDate(1)} style={styles.navBtn}>
          <ArrowRight size={20} color={theme.colors.textPrimary} strokeWidth={3} />
        </TouchableOpacity>
      </View>
    );
  };

  const renderMonthlyView = () => (
    <Animated.View entering={FadeIn.duration(400)} style={styles.calendarCard}>
      <View style={styles.weekDaysRow}>
        {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((d, i) => (
          <Text key={i} style={styles.weekDayLabel}>{d}</Text>
        ))}
      </View>
      <View style={styles.daysGrid}>
        {monthDays.map((date, i) => {
          const stats = getDayStats(date);
          const isToday = date && date.toDateString() === today.toDateString();
          const isSelected = date && date.toDateString() === selectedDate.toDateString();
          const isFuture = date && date > today;
          
          return (
            <View key={i} style={styles.dayCellContainer}>
              {!date ? <View style={styles.dayCellEmpty} /> : (
                <TouchableOpacity
                  onPress={() => { haptics.selection(); setSelectedDate(date); setViewType("DAILY"); }}
                  style={[
                    styles.dayCell,
                    isToday && styles.dayCellToday,
                    isSelected && !isToday && styles.dayCellSelected,
                    isFuture && styles.dayCellFuture
                  ]}
                >
                  <Text style={[styles.dayText, isFuture && styles.dayTextFuture]}>{date.getDate()}</Text>
                  {stats?.hasProgress && (
                    <View style={styles.progressRingContainer}>
                      <View 
                        style={[
                          styles.progressRing, 
                          { 
                            height: `${stats.ratio * 100}%`,
                            backgroundColor: stats.isFullyDone ? theme.colors.primary : theme.colors.accent 
                          }
                        ]} 
                      />
                    </View>
                  )}
                </TouchableOpacity>
              )}
            </View>
          );
        })}
      </View>
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendIndicator, { backgroundColor: theme.colors.primary }]} />
          <Text style={styles.legendText}>100% DONE</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendIndicator, { backgroundColor: theme.colors.accent }]} />
          <Text style={styles.legendText}>PARTIAL</Text>
        </View>
      </View>
    </Animated.View>
  );

  const renderWeeklyView = () => (
    <Animated.View entering={FadeIn.duration(400)} style={styles.weeklyContainer}>
      <View style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <TrendingUp size={16} color={theme.colors.textPrimary} strokeWidth={3} />
          <Text style={styles.chartTitle}>WEEKLY INTENSITY</Text>
        </View>
        <View style={styles.barsContainer}>
          {weeklyDays.map((date, i) => {
            const stats = getDayStats(date);
            const height = Math.max(10, stats.ratio * 100);
            const isToday = date.toDateString() === today.toDateString();
            
            return (
              <View key={i} style={styles.barCol}>
                <View style={styles.barTrack}>
                  <View 
                    style={[
                      styles.barFill, 
                      { 
                        height: `${height}%`, 
                        backgroundColor: stats.isFullyDone ? theme.colors.primary : theme.colors.accent 
                      }
                    ]} 
                  />
                </View>
                <Text style={[styles.barLabel, isToday && styles.barLabelToday]}>
                  {date.toLocaleDateString("en-US", { weekday: "narrow" })}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.weeklyList}>
        {weeklyDays.map((date, i) => {
          const stats = getDayStats(date);
          const isToday = date.toDateString() === today.toDateString();
          return (
            <TouchableOpacity 
              key={i} 
              style={[styles.weekRow, isToday && styles.weekRowToday]}
              onPress={() => { haptics.selection(); setSelectedDate(date); setViewType("DAILY"); }}
            >
              <View style={styles.weekRowLeft}>
                <Text style={styles.weekRowDay}>{date.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase()}</Text>
                <Text style={styles.weekRowDate}>{date.getDate()}</Text>
              </View>
              <View style={styles.weekRowCenter}>
                <View style={styles.progressSmallTrack}>
                  <View style={[styles.progressSmallFill, { width: `${stats.ratio * 100}%`, backgroundColor: stats.isFullyDone ? theme.colors.primary : theme.colors.accent }]} />
                </View>
                <Text style={styles.weekRowStats}>{stats.completed} OF {stats.total} COMPLETED</Text>
              </View>
              <ChevronRight size={18} color={theme.colors.textSecondary} strokeWidth={3} />
            </TouchableOpacity>
          );
        })}
      </View>
    </Animated.View>
  );

  const renderDailyView = () => {
    const dailyHabits = habits;
    const scheduledTasks = (widgets || []).flatMap(w => w.items || []).filter(t => !t.completed);

    return (
      <Animated.View entering={FadeIn.duration(400)} style={styles.dailyContainer}>
        <View style={styles.dailyCard}>
          <View style={styles.dailyHeader}>
            <View style={styles.dailyHeaderLeft}>
              <Target size={20} color={theme.colors.primary} strokeWidth={3} />
              <Text style={styles.dailyTitle}>HABITS RECAP</Text>
            </View>
            <View style={styles.dailyPill}>
              <Text style={styles.dailyPillText}>
                {dailyHabits.filter(h => isHabitCompleteOnDate(h, selectedDate)).length}/{dailyHabits.length}
              </Text>
            </View>
          </View>
          
          <View style={styles.timeline}>
            {dailyHabits.map((habit, idx) => {
              const done = isHabitCompleteOnDate(habit, selectedDate);
              const reminder = habit.reminder?.enabled 
                ? formatTime(habit.reminder.hour, habit.reminder.minute)
                : "NO TIME";
              
              return (
                <View key={habit.id} style={styles.timelineItem}>
                  <View style={styles.timelineLeft}>
                    <Text style={styles.timelineTime}>{reminder}</Text>
                    <View style={[styles.timelineConnector, idx === dailyHabits.length - 1 && { height: 0 }]} />
                    <View style={[styles.timelineDot, done && styles.timelineDotDone]}>
                      {done && <Check size={10} color={theme.colors.surface} strokeWidth={5} />}
                    </View>
                  </View>
                  <View style={[styles.timelineContent, done && styles.timelineContentDone]}>
                    <Text style={[styles.timelineTitle, done && styles.timelineTitleDone]}>
                      {habit.title.toUpperCase()}
                    </Text>
                    <Text style={styles.timelineType}>{habit.habitType?.toUpperCase() || "CHECK"}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        <View style={[styles.dailyCard, { marginTop: 20 }]}>
          <View style={styles.dailyHeader}>
            <View style={styles.dailyHeaderLeft}>
              <ListTodo size={20} color={theme.colors.accent} strokeWidth={3} />
              <Text style={styles.dailyTitle}>OPEN ACTIONS</Text>
            </View>
          </View>
          
          {scheduledTasks.length === 0 ? (
            <View style={styles.emptyDaily}>
              <Zap size={24} color={theme.colors.surfaceMuted} strokeWidth={2} />
              <Text style={styles.emptyDailyText}>SYSTEM CLEAR. NO PENDING ACTIONS.</Text>
            </View>
          ) : (
            <View style={styles.taskList}>
              {scheduledTasks.map(task => (
                <View key={task.id} style={styles.taskItem}>
                  <View style={styles.taskCheck} />
                  <Text style={styles.taskText}>{task.title.toUpperCase()}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </Animated.View>
    );
  };

  const completionRate = habits.length > 0 
    ? Math.round((habits.filter(h => isHabitCompleteOnDate(h, selectedDate)).length / habits.length) * 100) 
    : 0;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />
      <ScreenWrapper>
        {renderHeader()}
        {renderTabs()}
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {renderDateSelector()}
          
          {viewType === "MONTHLY" && renderMonthlyView()}
          {viewType === "WEEKLY" && renderWeeklyView()}
          {viewType === "DAILY" && renderDailyView()}

          <Animated.View entering={FadeInDown.delay(200)} style={styles.performanceCard}>
            <View style={styles.perfHeader}>
              <Activity size={18} color={theme.colors.surface} strokeWidth={3} />
              <Text style={styles.perfTitle}>PERFORMANCE SCORE</Text>
            </View>
            <View style={styles.perfMain}>
              <View style={styles.perfScoreGroup}>
                <Text style={styles.perfScore}>{completionRate}</Text>
                <Text style={styles.perfPercent}>%</Text>
              </View>
              <View style={styles.perfMetrics}>
                <View style={styles.perfMetric}>
                  <Flame size={14} color={theme.colors.accent} strokeWidth={3} />
                  <Text style={styles.perfMetricVal}>{habits.filter(h => isHabitCompleteOnDate(h, selectedDate)).length} DONE</Text>
                </View>
                <View style={styles.perfMetric}>
                  <CalendarDays size={14} color={theme.colors.primary} strokeWidth={3} />
                  <Text style={styles.perfMetricVal}>DAILY GOAL</Text>
                </View>
              </View>
            </View>
            <View style={styles.perfFooter}>
              <View style={styles.perfTrack}>
                <View style={[styles.perfFill, { width: `${completionRate}%` }]} />
              </View>
            </View>
          </Animated.View>
        </ScrollView>
      </ScreenWrapper>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.background },
  
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 3,
    borderColor: theme.colors.textPrimary,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.colors.background,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 4,
  },
  headerTitleGroup: { flex: 1, marginLeft: 16 },
  headerTitle: { fontSize: 18, fontWeight: "900", color: theme.colors.textPrimary, letterSpacing: -0.5 },
  headerSubtitle: { fontSize: 10, fontWeight: "800", color: theme.colors.textSecondary, letterSpacing: 1 },
  headerIcon: { width: 44, alignItems: "center", justifyContent: "center" },
  headerDivider: {
    height: 2,
    backgroundColor: theme.colors.textPrimary,
    opacity: 0.1,
    marginHorizontal: 20,
  },

  tabsWrapper: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 2,
    borderColor: theme.colors.surfaceMuted,
  },
  tabsContainer: {
    flexDirection: "row",
    backgroundColor: theme.colors.surfaceMuted,
    padding: 4,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 10,
  },
  activeTab: { backgroundColor: theme.colors.textPrimary },
  tabText: { fontSize: 10, fontWeight: "900", color: theme.colors.textPrimary, letterSpacing: 0.5 },
  activeTabText: { color: theme.colors.surface },

  scrollContent: { padding: 20, paddingBottom: 60 },

  dateSelector: { 
    flexDirection: "row", 
    alignItems: "center", 
    justifyContent: "space-between", 
    marginBottom: 24,
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 8,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
  },
  navBtn: {
    width: 40,
    height: 40,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  dateTitleContainer: { alignItems: "center" },
  dateLabel: { fontSize: 18, fontWeight: "900", color: theme.colors.textPrimary, letterSpacing: -0.5 },
  dateSubLabel: { fontSize: 10, fontWeight: "800", color: theme.colors.textSecondary, letterSpacing: 2 },

  calendarCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderRadius: 24,
    padding: 20,
    borderBottomWidth: 7,
  },
  weekDaysRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
    paddingBottom: 10,
    borderBottomWidth: 2,
    borderColor: theme.colors.surfaceMuted,
  },
  weekDayLabel: { width: 36, textAlign: "center", fontSize: 9, fontWeight: "900", color: theme.colors.textSecondary },
  daysGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "space-between" },
  dayCellContainer: { width: "12%", aspectRatio: 1, alignItems: "center", justifyContent: "center" },
  dayCell: {
    width: "100%",
    height: "100%",
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  dayCellEmpty: { width: "100%", height: "100%" },
  dayCellToday: { borderColor: theme.colors.primary, borderWidth: 3 },
  dayCellSelected: { backgroundColor: "rgba(63, 193, 201, 0.1)" },
  dayCellFuture: { opacity: 0.4, borderStyle: "dashed" },
  dayText: { fontSize: 13, fontWeight: "900", color: theme.colors.textPrimary },
  dayTextFuture: { color: theme.colors.textSecondary },
  progressRingContainer: { position: "absolute", bottom: 0, left: 0, right: 0, top: 0, justifyContent: "flex-end", opacity: 0.3 },
  progressRing: { width: "100%" },

  legendRow: { flexDirection: "row", gap: 16, marginTop: 20, justifyContent: "center" },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendIndicator: { width: 8, height: 8, borderRadius: 2, borderWidth: 1, borderColor: theme.colors.textPrimary },
  legendText: { fontSize: 9, fontWeight: "900", color: theme.colors.textSecondary },

  chartCard: {
    backgroundColor: theme.colors.darkBlue,
    borderRadius: 24,
    padding: 20,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 7,
  },
  chartHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 20 },
  chartTitle: { fontSize: 12, fontWeight: "900", color: theme.colors.surface, letterSpacing: 1 },
  barsContainer: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", height: 120 },
  barCol: { alignItems: "center", gap: 8, width: "12%" },
  barTrack: { height: 100, width: "100%", backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 6, justifyContent: "flex-end", overflow: "hidden" },
  barFill: { width: "100%", borderRadius: 4 },
  barLabel: { fontSize: 10, fontWeight: "900", color: "rgba(255,255,255,0.6)" },
  barLabelToday: { color: theme.colors.primary },

  weeklyList: { marginTop: 24, gap: 12 },
  weekRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    padding: 16,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  weekRowToday: { backgroundColor: "rgba(63, 193, 201, 0.05)" },
  weekRowLeft: { width: 40, alignItems: "center", marginRight: 16 },
  weekRowDay: { fontSize: 10, fontWeight: "900", color: theme.colors.textSecondary },
  weekRowDate: { fontSize: 18, fontWeight: "900", color: theme.colors.textPrimary },
  weekRowCenter: { flex: 1 },
  progressSmallTrack: { height: 6, backgroundColor: theme.colors.surfaceMuted, borderRadius: 3, marginBottom: 4, overflow: "hidden" },
  progressSmallFill: { height: "100%", borderRadius: 3 },
  weekRowStats: { fontSize: 9, fontWeight: "900", color: theme.colors.textSecondary },

  dailyContainer: { gap: 20 },
  dailyCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 24,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    padding: 20,
    borderBottomWidth: 7,
  },
  dailyHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 24 },
  dailyHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  dailyTitle: { fontSize: 14, fontWeight: "900", color: theme.colors.textPrimary, letterSpacing: 0.5 },
  dailyPill: { backgroundColor: theme.colors.primaryBg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1.5, borderColor: theme.colors.primary },
  dailyPillText: { fontSize: 11, fontWeight: "900", color: theme.colors.textPrimary },
  
  timeline: { paddingLeft: 10 },
  timelineItem: { flexDirection: "row", marginBottom: 20 },
  timelineLeft: { width: 70, alignItems: "center", marginRight: 16 },
  timelineTime: { fontSize: 9, fontWeight: "900", color: theme.colors.textSecondary, marginBottom: 8 },
  timelineConnector: { position: "absolute", top: 25, bottom: -20, width: 2, backgroundColor: theme.colors.surfaceMuted },
  timelineDot: { 
    width: 24, 
    height: 24, 
    borderRadius: 12, 
    backgroundColor: theme.colors.surface, 
    borderWidth: 2, 
    borderColor: theme.colors.surfaceMuted,
    zIndex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  timelineDotDone: { backgroundColor: theme.colors.primary, borderColor: theme.colors.textPrimary },
  timelineContent: { flex: 1, backgroundColor: theme.colors.surfaceMuted, padding: 12, borderRadius: 14, borderWidth: 1.5, borderColor: theme.colors.surfaceMuted },
  timelineContentDone: { backgroundColor: theme.colors.white, borderColor: theme.colors.textPrimary },
  timelineTitle: { fontSize: 12, fontWeight: "900", color: theme.colors.textPrimary },
  timelineTitleDone: { color: theme.colors.textSecondary, textDecorationLine: "line-through" },
  timelineType: { fontSize: 8, fontWeight: "800", color: theme.colors.textSecondary, marginTop: 2, letterSpacing: 1 },

  emptyDaily: { alignItems: "center", paddingVertical: 30, gap: 12 },
  emptyDailyText: { fontSize: 10, fontWeight: "900", color: theme.colors.textSecondary, textAlign: "center" },
  taskList: { gap: 10 },
  taskItem: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  taskCheck: { width: 18, height: 18, borderRadius: 5, borderWidth: 2, borderColor: theme.colors.textPrimary },
  taskText: { fontSize: 12, fontWeight: "800", color: theme.colors.textPrimary },

  performanceCard: {
    backgroundColor: theme.colors.textPrimary,
    borderRadius: 24,
    padding: 24,
    marginTop: 30,
    borderBottomWidth: 8,
    borderColor: "rgba(0,0,0,0.2)",
  },
  perfHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 20 },
  perfTitle: { fontSize: 12, fontWeight: "900", color: theme.colors.surface, letterSpacing: 1.5 },
  perfMain: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  perfScoreGroup: { flexDirection: "row", alignItems: "flex-end" },
  perfScore: { fontSize: 52, fontWeight: "900", color: theme.colors.surface, lineHeight: 54 },
  perfPercent: { fontSize: 20, fontWeight: "900", color: theme.colors.primary, marginBottom: 8, marginLeft: 2 },
  perfMetrics: { gap: 10 },
  perfMetric: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(255,255,255,0.1)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  perfMetricVal: { fontSize: 10, fontWeight: "900", color: theme.colors.surface },
  perfFooter: { marginTop: 20 },
  perfTrack: { height: 8, backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 4, overflow: "hidden" },
  perfFill: { height: "100%", backgroundColor: theme.colors.primary, borderRadius: 4 },
});
