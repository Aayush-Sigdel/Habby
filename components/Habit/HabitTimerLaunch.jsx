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
import { haptics } from "../../utils/haptics";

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
            <CheckCircle2 size={14} color={theme.colors.white} strokeWidth={2.5} />
          </View>
          <View>
            <Text style={styles.titleDone}>Completed Today</Text>
            {!!linkedRoutineName && (
              <Text style={styles.subTextDone} numberOfLines={1}>
                {linkedRoutineName}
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
          <Timer size={13} color={TIMER_COLOR} strokeWidth={2.5} />
        </View>
        <View>
          <Text style={styles.title} numberOfLines={1}>
            {linkedRoutineName || "Start Focus Session"}
          </Text>
        </View>
      </View>
      <View style={styles.rightBlock}>
        <View style={styles.durationPill}>
          <Text style={styles.durationPillText}>{label}</Text>
        </View>
        <ChevronRight size={14} color={TIMER_COLOR + "80"} strokeWidth={2.5} />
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
    backgroundColor: TIMER_COLOR + "0E",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: TIMER_COLOR + "26",
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 4,
  },
  cardDone: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: TIMER_COLOR + "12",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: TIMER_COLOR + "2F",
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 4,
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
    gap: 6,
  },
  statusBadge: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: TIMER_COLOR + "1E",
    borderWidth: 1,
    borderColor: TIMER_COLOR + "30",
  },
  statusBadgeDone: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: TIMER_COLOR,
  },
  title: {
    color: theme.colors.dark.textBright,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.2,
    maxWidth: 170,
  },
  subText: {
    color: theme.colors.dark.textHint,
    fontSize: 10,
    fontWeight: "600",
    marginTop: 1,
  },
  titleDone: {
    color: TIMER_COLOR,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.1,
  },
  subTextDone: {
    color: TIMER_COLOR + "C0",
    fontSize: 10,
    fontWeight: "600",
    marginTop: 2,
    maxWidth: 170,
  },
  durationPill: {
    backgroundColor: TIMER_COLOR + "20",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  durationPillDone: {
    backgroundColor: TIMER_COLOR + "24",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  durationPillText: {
    color: TIMER_COLOR,
    fontSize: 10,
    fontWeight: "800",
  },
  durationPillTextDone: {
    color: TIMER_COLOR + "D9",
    fontSize: 10,
    fontWeight: "800",
  },
});
