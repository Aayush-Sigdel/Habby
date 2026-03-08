import React, { useState, useRef } from "react";
import { StyleSheet, Text, View, Pressable, Switch } from "react-native";

import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  LinearTransition,
  withTiming,
  interpolate,
} from "react-native-reanimated";

import { Swipeable } from "react-native-gesture-handler";
import { Check, Flower2, Trash2, Edit2, Bell, ChevronUp, ChevronDown } from "lucide-react-native";
import { getWeekKey } from "../../contexts/AppContext";
import theme from "../../constants/theme";

const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const SCHEDULE_OPTIONS = ["Daily", "Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

// Today's day index (0=Mon .. 6=Sun)
const getTodayIndex = () => {
  const d = new Date().getDay(); // 0=Sun
  return d === 0 ? 6 : d - 1;
};

// ==========================================
// --- DAY CIRCLE ---
// ==========================================

const DayCircle = ({ dayLabel, isChecked, onPress, disabled }) => {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    if (disabled) return;
    scale.value = withSequence(
      withSpring(0.75, { damping: 12 }),
      withSpring(1, { damping: 10, stiffness: 200 }),
    );
    onPress();
  };

  return (
    <Pressable onPress={handlePress} disabled={disabled}>
      <Animated.View
        style={[
          styles.circle,
          animatedStyle,
          isChecked && styles.circleChecked,
          disabled && !isChecked && styles.circleDisabled,
        ]}
      >
        {isChecked
          ? <Check color={theme.colors.white} size={11} strokeWidth={3.5} />
          : <Text style={[styles.dayLabel, disabled && { opacity: 0.35 }]}>{dayLabel}</Text>
        }
      </Animated.View>
    </Pressable>
  );
};

// ==========================================
// --- HABIT CARD ---
// ==========================================

const HabitCard = ({ habit, onDelete, onEdit, onToggleDay }) => {
  const weekKey = getWeekKey();
  const todayIndex = getTodayIndex();
  const [checkedDays, setCheckedDays] = useState(habit.checkedDays?.[weekKey] || []);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderHour, setReminderHour] = useState(8);
  const [reminderMinute, setReminderMinute] = useState(0);
  const [reminderAmPm, setReminderAmPm] = useState("AM");
  // "Daily" or a day label like "Mo", "Tu", etc. (multi-select)
  const [reminderSchedule, setReminderSchedule] = useState(["Daily"]);
  const [reminderOpen, setReminderOpen] = useState(false);
  const chevronRotation = useSharedValue(0);
  const swipeableRef = useRef(null);
  const Icon = habit.icon || Flower2;

  const toggleReminder = () => {
    const next = !reminderOpen;
    setReminderOpen(next);
    chevronRotation.value = withTiming(next ? 1 : 0, { duration: 220 });
  };

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(chevronRotation.value, [0, 1], [0, 180])}deg` }],
  }));

  const toggleDay = (dayIndex) => {
    if (dayIndex !== todayIndex) return;
    setCheckedDays((prev) => {
      const next = prev.includes(dayIndex)
        ? prev.filter((d) => d !== dayIndex)
        : [...prev, dayIndex];
      onToggleDay?.(habit.id, weekKey, next);
      return next;
    });
  };

  const toggleSchedule = (option) => {
    if (option === "Daily") {
      setReminderSchedule(["Daily"]);
    } else {
      setReminderSchedule((prev) => {
        const without = prev.filter((s) => s !== "Daily");
        return without.includes(option)
          ? without.filter((s) => s !== option) || ["Daily"]
          : [...without, option];
      });
    }
  };

  const handleEdit = () => {
    swipeableRef.current?.close();
    onEdit(habit);
  };

  const renderRightActions = () => (
    <View style={styles.swipeActions}>
      <Pressable style={styles.editBtn} onPress={handleEdit}>
        <Edit2 color={theme.colors.dark.textPrimary} size={16} />
      </Pressable>
      <Pressable style={styles.deleteBtn} onPress={() => onDelete(habit.id)}>
        <Trash2 color={theme.colors.dark.textPrimary} size={16} />
      </Pressable>
    </View>
  );

  return (
    <Swipeable ref={swipeableRef} renderRightActions={renderRightActions} overshootRight={false}>
      <Animated.View layout={LinearTransition.springify().damping(16)} style={styles.card}>

        {/* ── Header ── */}
        <View style={styles.header}>
          <Icon size={13} color={theme.colors.dark.textMuted} strokeWidth={2} />
          <Text style={styles.title} numberOfLines={1}>{habit.title}</Text>
          <Pressable onPress={toggleReminder} hitSlop={10} style={styles.chevronBtn}>
            <Animated.View style={chevronStyle}>
              <ChevronDown
                size={15}
                color={reminderOpen ? theme.colors.dark.textSecondary : theme.colors.dark.textHint}
                strokeWidth={2.5}
              />
            </Animated.View>
          </Pressable>
        </View>

        {/* ── Weekly tracker ── */}
        <View style={styles.daysRow}>
          {DAYS.map((day, i) => (
            <DayCircle
              key={i}
              dayLabel={day}
              isChecked={checkedDays.includes(i)}
              onPress={() => toggleDay(i)}
              disabled={i !== todayIndex}
            />
          ))}
        </View>

        {/* ── Reminder (collapsible) ── */}
        {reminderOpen && (
          <>
            <View style={styles.reminderRow}>
              <View style={styles.reminderLeft}>
                <Bell
                  size={12}
                  color={reminderEnabled ? theme.colors.dark.iconMuted : theme.colors.dark.textHint}
                />
                <Text style={[styles.reminderLabel, reminderEnabled && { color: theme.colors.dark.iconMuted }]}>
                  Reminder
                </Text>
                {reminderEnabled && (
                  <View style={styles.timePill}>
                    {/* Hour */}
                    <Pressable onPress={() => setReminderHour((h) => (h === 1 ? 12 : h - 1))}>
                      <ChevronDown color={theme.colors.dark.iconMuted} size={12} />
                    </Pressable>
                    <Text style={styles.timeNum}>{String(reminderHour).padStart(2, "0")}</Text>
                    <Pressable onPress={() => setReminderHour((h) => (h === 12 ? 1 : h + 1))}>
                      <ChevronUp color={theme.colors.dark.iconMuted} size={12} />
                    </Pressable>
                    <Text style={styles.timeDot}>:</Text>
                    {/* Minute */}
                    <Pressable onPress={() => setReminderMinute((m) => (m - 5 + 60) % 60)}>
                      <ChevronDown color={theme.colors.dark.iconMuted} size={12} />
                    </Pressable>
                    <Text style={styles.timeNum}>{String(reminderMinute).padStart(2, "0")}</Text>
                    <Pressable onPress={() => setReminderMinute((m) => (m + 5) % 60)}>
                      <ChevronUp color={theme.colors.dark.iconMuted} size={12} />
                    </Pressable>
                    {/* AM/PM */}
                    <Pressable style={styles.ampm} onPress={() => setReminderAmPm((v) => (v === "AM" ? "PM" : "AM"))}>
                      <Text style={styles.ampmText}>{reminderAmPm}</Text>
                    </Pressable>
                  </View>
                )}
              </View>
              <Switch
                value={reminderEnabled}
                onValueChange={setReminderEnabled}
                trackColor={{ false: theme.colors.dark.trackInactive, true: theme.colors.dark.trackActive }}
                thumbColor={theme.colors.white}
                style={styles.switch}
              />
            </View>

            {reminderEnabled && (
              <View style={styles.scheduleRow}>
                {SCHEDULE_OPTIONS.map((opt) => {
                  const active = reminderSchedule.includes(opt);
                  return (
                    <Pressable
                      key={opt}
                      style={[styles.scheduleChip, active && styles.scheduleChipActive]}
                      onPress={() => toggleSchedule(opt)}
                    >
                      <Text style={[styles.scheduleChipText, active && styles.scheduleChipTextActive]}>
                        {opt}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </>
        )}
      </Animated.View>
    </Swipeable>
  );
};

export default HabitCard;

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingTop: 13,
    paddingBottom: 11,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
  },

  /* Header */
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  chevronBtn: {
    padding: 2,
  },
  title: {
    color: theme.colors.dark.textBright,
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
    letterSpacing: 0.1,
  },

  /* Day circles */
  daysRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 11,
  },
  circle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
    justifyContent: "center",
    alignItems: "center",
  },
  circleChecked: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  circleDisabled: {
    opacity: 0.35,
  },
  dayLabel: {
    color: theme.colors.dark.textHint,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.3,
  },

  /* Reminder */
  reminderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: theme.colors.dark.surfaceSubtle,
  },
  reminderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flex: 1,
  },
  reminderLabel: {
    color: theme.colors.dark.textHint,
    fontSize: 11,
    fontWeight: "600",
  },
  timePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: theme.colors.dark.divider,
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 3,
    marginLeft: 2,
  },
  timeNum: {
    color: theme.colors.dark.textBright,
    fontSize: 12,
    fontWeight: "700",
    minWidth: 14,
    textAlign: "center",
  },
  timeDot: {
    color: theme.colors.dark.textHint,
    fontSize: 12,
    fontWeight: "700",
  },
  ampm: {
    backgroundColor: theme.colors.dark.border,
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
    marginLeft: 1,
  },
  ampmText: {
    color: theme.colors.dark.iconMuted,
    fontSize: 9,
    fontWeight: "800",
  },
  switch: {
    transform: [{ scaleX: 0.78 }, { scaleY: 0.78 }],
    marginLeft: 4,
  },

  /* Schedule chips */
  scheduleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
    marginTop: 8,
  },
  scheduleChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
  },
  scheduleChipActive: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  scheduleChipText: {
    color: theme.colors.dark.textHint,
    fontSize: 10,
    fontWeight: "600",
  },
  scheduleChipTextActive: {
    color: theme.colors.white,
    fontWeight: "700",
  },

  /* Swipe actions */
  swipeActions: {
    flexDirection: "row",
    alignItems: "stretch",
    marginBottom: 8,
    marginLeft: 6,
    borderRadius: 14,
    overflow: "hidden",
  },
  editBtn: {
    backgroundColor: theme.colors.dark.border,
    justifyContent: "center",
    alignItems: "center",
    width: 50,
  },
  deleteBtn: {
    backgroundColor: theme.colors.dark.surfaceSubtle,
    justifyContent: "center",
    alignItems: "center",
    width: 50,
  },
});

