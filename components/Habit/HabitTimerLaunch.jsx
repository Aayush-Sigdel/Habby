/**
 * HabitTimerLaunch
 * Shown inside HabitCard for timer-type habits.
 * Displays today's status + a "Start Focus Session" button that navigates
 * to the Focus page with the habit's target duration pre-loaded.
 * When the Focus session finishes, the Focus page calls markHabitDayDone()
 * which automatically updates this habit's daily completion.
 */
import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { Timer, CheckCircle2, ChevronRight } from "lucide-react-native";
import { useRouter } from "expo-router";
import { getWeekKey, useAppContext } from "../../contexts/AppContext";
import theme from "../../constants/theme";
import { haptics } from "../../utils/haptics";

const TIMER_COLOR = "#3FC1C9";

const fmtDuration = (hours = 0, minutes = 25) => {
  if (hours > 0 && minutes > 0) return `${hours}H ${minutes}M`;
  if (hours > 0) return `${hours}H`;
  return `${minutes}M`;
};

const HabitTimerLaunch = ({ habit }) => {
  const router = useRouter();
  const { focusTasks } = useAppContext();
  const weekKey = getWeekKey();
  const todayIndex = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1;

  const isDone = (habit.checkedDays?.[weekKey] || []).includes(todayIndex);
  const linkedRoutine = habit.linkedRoutineId 
    ? focusTasks.find(t => t.id === habit.linkedRoutineId)
    : null;
  const linkedRoutineName = linkedRoutine?.name || habit.linkedRoutineName || "";
  const targetMinutes =
    (habit.timerHours || 0) * 60 + (habit.timerMinutes || 25);
  const label = fmtDuration(habit.timerHours || 0, habit.timerMinutes || 25);

  const handleLaunch = () => {
    haptics.medium();
    const params = [
      `habitId=${habit.id}`,
      `targetMinutes=${targetMinutes}`,
      `habitTitle=${encodeURIComponent(habit.title)}`,
      linkedRoutineName ? `routineName=${encodeURIComponent(linkedRoutineName)}` : "",
    ].filter(Boolean).join("&");
    router.push(`/(main)/focus?${params}`);
  };

  if (isDone) {
    return (
      <View style={styles.cardDone}>
        <View style={styles.leftBlock}>
          <View style={styles.statusBadgeDone}>
            <CheckCircle2 size={16} color={theme.colors.surface} strokeWidth={3} />
          </View>
          <View>
            <Text style={styles.titleDone}>COMPLETED TODAY</Text>
            {!!linkedRoutineName && (
              <Text style={styles.subTextDone} numberOfLines={1}>
                {linkedRoutineName.toUpperCase()}
              </Text>
            )}
          </View>
        </View>
        <View style={styles.durationPillDone}>
          <Text style={styles.durationPillTextDone}>{label}</Text>
        </View>
      </View>
    );
  }

  return (
    <Pressable style={styles.cardLaunch} onPress={handleLaunch}>
      <View style={styles.leftBlock}>
        <View style={styles.statusBadge}>
          <Timer size={16} color={theme.colors.textPrimary} strokeWidth={3} />
        </View>
        <View>
          <Text style={styles.title} numberOfLines={1}>
            {linkedRoutineName ? linkedRoutineName.toUpperCase() : "START FOCUS SESSION"}
          </Text>
        </View>
      </View>
      <View style={styles.rightBlock}>
        <View style={styles.durationPill}>
          <Text style={styles.durationPillText}>{label}</Text>
        </View>
        <ChevronRight size={18} color={theme.colors.textPrimary} strokeWidth={3} />
      </View>
    </Pressable>
  );
};

export default HabitTimerLaunch;

const styles = StyleSheet.create({
  cardLaunch: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: TIMER_COLOR,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  cardDone: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.textSecondary,
    borderBottomWidth: 3,
    borderStyle: 'dashed',
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  leftBlock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  rightBlock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  statusBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  statusBadgeDone: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.textSecondary,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.5,
    maxWidth: 160,
  },
  titleDone: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  subTextDone: {
    color: theme.colors.textSecondary,
    fontSize: 9,
    fontWeight: "800",
    marginTop: 2,
    maxWidth: 160,
  },
  durationPill: {
    backgroundColor: theme.colors.surface,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  durationPillDone: {
    backgroundColor: theme.colors.textSecondary,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  durationPillText: {
    color: theme.colors.textPrimary,
    fontSize: 10,
    fontWeight: "900",
  },
  durationPillTextDone: {
    color: theme.colors.surface,
    fontSize: 10,
    fontWeight: "900",
  },
});
