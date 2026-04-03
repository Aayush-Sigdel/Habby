import React, { useMemo, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  ActivityIndicator,
} from "react-native";
import { useRouter, Redirect } from "expo-router";
import {
  ChevronLeft,
  Calendar as CalendarIcon,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
} from "lucide-react-native";
import ScreenWrapper from "../components/Common/ScreenWrapper";
import { getWeekKey, useAppContext } from "../contexts/AppContext";
import { useSubscription } from "../contexts/SubscriptionContext";
import theme from "../constants/theme";
import { haptics } from "../utils/haptics";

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

  if (habit.checkedDays?.[weekKey]?.includes(dayIndex)) {
    return true;
  }

  if ((habit.habitType || "check") === "counter") {
    const count = habit.counters?.[weekKey]?.[dayIndex] || 0;
    return count >= (habit.counterTarget || 1);
  }

  return false;
};

export default function CalendarScreen() {
  const router = useRouter();
  const { habits } = useAppContext();
  const { isProActive, loading } = useSubscription();
  const today = startOfDay(new Date());
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const monthDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const days = [];
    const firstDayOfWeek = (firstDay.getDay() + 6) % 7;
    for (let i = 0; i < firstDayOfWeek; i++) {
      days.push(null);
    }
    for (let i = 1; i <= lastDay.getDate(); i++) {
      days.push(new Date(year, month, i));
    }
    return days;
  }, [currentMonth]);

  const changeMonth = (offset) => {
    haptics.selection();
    setCurrentMonth(
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() + offset, 1),
    );
  };

  const getDayStats = (date) => {
    if (!date) return null;
    const completed = habits.filter((h) => isHabitCompleteOnDate(h, date));
    return {
      completed: completed.length,
      total: habits.length,
      isFullyDone: habits.length > 0 && completed.length === habits.length,
      hasProgress: completed.length > 0,
    };
  };

  const monthlyStats = useMemo(() => {
    const validDays = monthDays.filter((d) => d && d <= today);
    if (validDays.length === 0) return { perfectDays: 0, avgCompletion: 0 };

    let totalProgress = 0;
    let perfectDays = 0;

    validDays.forEach((d) => {
      const stats = getDayStats(d);
      if (stats) {
        const dayProgress = stats.total > 0 ? stats.completed / stats.total : 0;
        totalProgress += dayProgress;
        if (stats.isFullyDone) perfectDays++;
      }
    });

    return {
      perfectDays,
      avgCompletion: Math.round((totalProgress / validDays.length) * 100),
    };
  }, [monthDays, habits, today]);

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!isProActive) {
    return <Redirect href="/(onboarding)/paywall" />;
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />
      <ScreenWrapper>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <ChevronLeft size={24} color={theme.colors.textPrimary} strokeWidth={3} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>JOURNAL</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {/* Month Selector */}
          <View style={styles.monthSelector}>
            <TouchableOpacity onPress={() => changeMonth(-1)} style={styles.navBtn}>
              <ChevronLeft size={20} color={theme.colors.textPrimary} strokeWidth={3} />
            </TouchableOpacity>
            <View style={styles.monthTitleBox}>
              <Text style={styles.monthTitle}>
                {currentMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" }).toUpperCase()}
              </Text>
            </View>
            <TouchableOpacity onPress={() => changeMonth(1)} style={styles.navBtn}>
              <ArrowRight size={20} color={theme.colors.textPrimary} strokeWidth={3} />
            </TouchableOpacity>
          </View>

          {/* Full Grid */}
          <View style={styles.calendarCard}>
            <View style={styles.weekDaysRow}>
              {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((d) => (
                <Text key={d} style={styles.weekDayLabel}>{d}</Text>
              ))}
            </View>
            <View style={styles.daysGrid}>
              {monthDays.map((date, i) => {
                const stats = getDayStats(date);
                const isToday = date && date.toDateString() === today.toDateString();
                const isFuture = date && date > today;

                return (
                  <View key={i} style={styles.dayCellContainer}>
                    {!date ? (
                      <View style={styles.dayCellEmpty} />
                    ) : (
                      <TouchableOpacity
                        style={[
                          styles.dayCell,
                          isToday && styles.dayCellToday,
                          stats?.isFullyDone && styles.dayCellDone,
                          isFuture && styles.dayCellFuture,
                        ]}
                        activeOpacity={0.7}
                      >
                        <Text style={[
                          styles.dayText,
                          stats?.isFullyDone && styles.dayTextDone,
                          isFuture && styles.dayTextFuture
                        ]}>
                          {date.getDate()}
                        </Text>
                        {stats?.hasProgress && !stats.isFullyDone && (
                          <View style={styles.progressDot} />
                        )}
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}
            </View>
          </View>

          {/* Stats Legend */}
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, { backgroundColor: theme.colors.primary }]} />
              <Text style={styles.legendText}>FULLY COMPLETED</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, { backgroundColor: theme.colors.surfaceMuted, borderWidth: 2, borderColor: theme.colors.primary }]} />
              <Text style={styles.legendText}>PARTIAL</Text>
            </View>
          </View>

          {/* Quick Insights */}
          <View style={styles.insightsSection}>
            <Text style={styles.sectionTitle}>MONTHLY INSIGHTS</Text>
            <View style={styles.insightCard}>
              <View style={styles.insightIconBox}>
                <CheckCircle2
                  size={20}
                  color={theme.colors.success}
                  strokeWidth={3}
                />
              </View>
              <View style={styles.insightContent}>
                <Text style={styles.insightLabel}>PERFECT DAYS</Text>
                <Text style={styles.insightValue}>
                  {monthlyStats.perfectDays} DAYS
                </Text>
              </View>
            </View>

            <View style={styles.insightCard}>
              <View
                style={[
                  styles.insightIconBox,
                  { backgroundColor: theme.colors.surfaceMuted },
                ]}
              >
                <Clock
                  size={20}
                  color={theme.colors.textPrimary}
                  strokeWidth={3}
                />
              </View>
              <View style={styles.insightContent}>
                <Text style={styles.insightLabel}>AVG. COMPLETION</Text>
                <Text style={styles.insightValue}>
                  {monthlyStats.avgCompletion}%
                </Text>
              </View>
            </View>
          </View>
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 3,
    borderColor: theme.colors.textPrimary,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  monthSelector: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  navBtn: {
    width: 44,
    height: 44,
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 4,
  },
  monthTitleBox: {
    flex: 1,
    backgroundColor: theme.colors.textPrimary,
    marginHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
    transform: [{ rotate: "-1deg" }],
  },
  monthTitle: {
    color: theme.colors.surface,
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 1,
  },
  calendarCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 3,
    borderColor: theme.colors.textPrimary,
    borderRadius: 20,
    padding: 16,
    borderBottomWidth: 8,
  },
  weekDaysRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
    paddingBottom: 8,
    borderBottomWidth: 2,
    borderColor: theme.colors.surfaceMuted,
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
    gap: 8,
    justifyContent: "center",
  },
  dayCellContainer: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  dayCell: {
    width: 38,
    height: 38,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  dayCellEmpty: {
    width: 38,
    height: 38,
  },
  dayCellToday: {
    borderColor: theme.colors.accent,
    borderWidth: 3,
  },
  dayCellDone: {
    backgroundColor: theme.colors.primary,
  },
  dayCellFuture: {
    opacity: 0.3,
    borderStyle: "dashed",
  },
  dayText: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
  },
  dayTextDone: {
    color: theme.colors.textPrimary,
  },
  dayTextFuture: {
    color: theme.colors.textSecondary,
  },
  progressDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.colors.primary,
    position: "absolute",
    bottom: 4,
  },
  legendRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 20,
    marginTop: 20,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  legendBox: {
    width: 12,
    height: 12,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textSecondary,
    letterSpacing: 0.5,
  },
  insightsSection: {
    marginTop: 30,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    marginBottom: 12,
    letterSpacing: 1,
  },
  insightCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    borderBottomWidth: 4,
  },
  insightIconBox: {
    width: 40,
    height: 40,
    backgroundColor: theme.colors.primaryBg,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  insightContent: {
    flex: 1,
  },
  insightLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textSecondary,
    marginBottom: 2,
  },
  insightValue: {
    fontSize: 16,
    fontWeight: "900",
    color: theme.colors.textPrimary,
  },
});
