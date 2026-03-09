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
import { getWeekKey } from "../../contexts/AppContext";
import theme from "../../constants/theme";

const TIMER_COLOR = "#3FC1C9";

const fmtDuration = (hours = 0, minutes = 25) => {
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h`;
  return `${minutes}m`;
};

const HabitTimerLaunch = ({ habit }) => {
  const router = useRouter();
  const weekKey = getWeekKey();
  const todayIndex = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1;

  const isDone = (habit.checkedDays?.[weekKey] || []).includes(todayIndex);
  const linkedRoutineName = habit.linkedRoutineName || "";
  const targetMinutes =
    (habit.timerHours || 0) * 60 + (habit.timerMinutes || 25);
  const label = fmtDuration(habit.timerHours || 0, habit.timerMinutes || 25);

  const handleLaunch = () => {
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
      <View style={styles.doneRow}>
        <CheckCircle2 size={14} color={TIMER_COLOR} strokeWidth={2.5} />
        <Text style={styles.doneText}>Done{linkedRoutineName ? ` · ${linkedRoutineName}` : ""}</Text>
        <Text style={styles.doneDur}>{label}</Text>
      </View>
    );
  }

  return (
    <Pressable style={styles.launchBtn} onPress={handleLaunch}>
      <Timer size={13} color={TIMER_COLOR} strokeWidth={2.5} />
      <Text style={styles.launchTitle} numberOfLines={1}>
        {linkedRoutineName || "Focus"}
      </Text>
      <View style={styles.durBadge}>
        <Text style={styles.durText}>{label}</Text>
      </View>
      <ChevronRight size={14} color={TIMER_COLOR + "80"} strokeWidth={2.5} />
    </Pressable>
  );
};

export default HabitTimerLaunch;

const styles = StyleSheet.create({
  launchBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: TIMER_COLOR + "10",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: TIMER_COLOR + "25",
    paddingVertical: 7,
    paddingHorizontal: 10,
    marginBottom: 4,
  },
  launchTitle: {
    flex: 1,
    color: theme.colors.dark.textBright,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.1,
  },
  durBadge: {
    backgroundColor: TIMER_COLOR + "20",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  durText: {
    color: TIMER_COLOR,
    fontSize: 10,
    fontWeight: "800",
  },
  doneRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: TIMER_COLOR + "10",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: TIMER_COLOR + "25",
    paddingVertical: 7,
    paddingHorizontal: 10,
    marginBottom: 4,
  },
  doneText: {
    flex: 1,
    color: TIMER_COLOR,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.1,
  },
  doneDur: {
    color: TIMER_COLOR + "90",
    fontSize: 10,
    fontWeight: "700",
  },
});
