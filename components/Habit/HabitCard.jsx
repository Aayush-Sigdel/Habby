import React, { useEffect, useRef, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Switch,
} from "react-native";

import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { Swipeable } from "react-native-gesture-handler";
import {
  Check,
  Flower2,
  Trash2,
  Edit2,
  Bell,
  ChevronUp,
  ChevronDown,
  Timer,
  Hash,
  CheckSquare,
} from "lucide-react-native";
import { getWeekKey } from "../../contexts/AppContext";
import theme from "../../constants/theme";
import HabitTimerLaunch from "./HabitTimerLaunch";
import HabitCounterBody from "./HabitCounterBody";
import { haptics } from "../../utils/haptics";
import {
  normaliseReminder,
  remindersEqual,
} from "../../utils/notifications";

const TYPE_META = {
  check: { Icon: CheckSquare, color: theme.colors.accent, label: "Check" },
  timer: { Icon: Timer, color: "#3FC1C9", label: "Timer" },
  counter: { Icon: Hash, color: "#9B59B6", label: "Counter" },
};

const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const SCHEDULE_OPTIONS = ["Daily", "Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const getTodayIndex = () => {
  const d = new Date().getDay();
  return d === 0 ? 6 : d - 1;
};

const WeekCell = ({
  label,
  checked,
  today,
  disabled,
  accentColor,
  onPress,
}) => {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    if (disabled) return;
    scale.value = withSequence(
      withTiming(0.95, { duration: 65 }),
      withTiming(1, { duration: 90 }),
    );
    haptics.selection();
    onPress?.();
  };

  return (
    <Pressable onPress={handlePress} disabled={disabled} style={styles.weekItem}>
      <Animated.View
        style={[
          styles.weekCell,
          today && { borderColor: `${accentColor}66` },
          checked && {
            backgroundColor: accentColor,
            borderColor: accentColor,
          },
          disabled && !checked && styles.weekCellDisabled,
          animatedStyle,
        ]}
      >
        {checked ? (
          <Check color={theme.colors.white} size={11} strokeWidth={3} />
        ) : (
          <View
            style={[
              styles.weekCellDot,
              today && { backgroundColor: `${accentColor}B3` },
            ]}
          />
        )}
      </Animated.View>
      <Text
        style={[
          styles.weekCellLabel,
          today && { color: accentColor },
          checked && styles.weekCellLabelActive,
          disabled && !today && styles.weekCellLabelMuted,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
};

const HabitCard = ({
  habit,
  onDelete,
  onEdit,
  onToggleDay,
  onCountUpdate,
  onReminderChange,
}) => {
  const weekKey = getWeekKey();
  const todayIndex = getTodayIndex();
  const habitType = habit.habitType || "check";
  const { Icon: TypeIcon, color: typeColor } = TYPE_META[habitType] || TYPE_META.check;
  const reminderState = normaliseReminder(habit.reminder);

  const [checkedDays, setCheckedDays] = useState(habit.checkedDays?.[weekKey] || []);
  const [reminderEnabled, setReminderEnabled] = useState(reminderState.enabled);
  const [reminderHour, setReminderHour] = useState(reminderState.hour);
  const [reminderMinute, setReminderMinute] = useState(reminderState.minute);
  const [reminderAmPm, setReminderAmPm] = useState(reminderState.ampm);
  const [reminderSchedule, setReminderSchedule] = useState(reminderState.schedule);
  const [reminderOpen, setReminderOpen] = useState(false);

  const chevronProgress = useSharedValue(0);
  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${chevronProgress.value * 180}deg` }],
  }));

  const swipeableRef = useRef(null);
  const Icon = habit.icon || Flower2;
  const lastReminderRef = useRef(reminderState);

  useEffect(() => {
    setCheckedDays(habit.checkedDays?.[weekKey] || []);
  }, [habit.checkedDays, weekKey]);

  useEffect(() => {
    const nextReminder = normaliseReminder(habit.reminder);
    lastReminderRef.current = nextReminder;
    setReminderEnabled(nextReminder.enabled);
    setReminderHour(nextReminder.hour);
    setReminderMinute(nextReminder.minute);
    setReminderAmPm(nextReminder.ampm);
    setReminderSchedule(nextReminder.schedule);
  }, [habit.reminder]);

  useEffect(() => {
    const nextReminder = normaliseReminder({
      enabled: reminderEnabled,
      hour: reminderHour,
      minute: reminderMinute,
      ampm: reminderAmPm,
      schedule: reminderSchedule,
    });

    if (remindersEqual(lastReminderRef.current, nextReminder)) return;

    lastReminderRef.current = nextReminder;
    onReminderChange?.(habit.id, nextReminder);
  }, [
    habit.id,
    onReminderChange,
    reminderEnabled,
    reminderHour,
    reminderMinute,
    reminderAmPm,
    reminderSchedule,
  ]);

  const toggleReminder = () => {
    const next = !reminderOpen;
    haptics.soft();
    setReminderOpen(next);
    chevronProgress.value = withTiming(next ? 1 : 0, { duration: 150 });
  };

  const toggleDay = (dayIndex) => {
    if (dayIndex !== todayIndex) return;
    const wasChecked = checkedDays.includes(dayIndex);
    const next = wasChecked
      ? checkedDays.filter((d) => d !== dayIndex)
      : [...checkedDays, dayIndex];

    setCheckedDays(next);
    onToggleDay?.(habit.id, weekKey, next);
    if (wasChecked) haptics.soft();
    else haptics.success();
  };

  const handleComplete = () => {
    if (!checkedDays.includes(todayIndex)) {
      const next = [...checkedDays, todayIndex];
      setCheckedDays(next);
      onToggleDay?.(habit.id, weekKey, next);
      haptics.success();
    }
  };

  const handleUncomplete = () => {
    const next = checkedDays.filter((d) => d !== todayIndex);
    setCheckedDays(next);
    onToggleDay?.(habit.id, weekKey, next);
    haptics.soft();
  };

  const toggleSchedule = (option) => {
    haptics.selection();
    if (option === "Daily") {
      setReminderSchedule(["Daily"]);
      return;
    }
    setReminderSchedule((prev) => {
      const without = prev.filter((s) => s !== "Daily");
      return without.includes(option)
        ? without.filter((s) => s !== option) || ["Daily"]
        : [...without, option];
    });
  };

  const handleEdit = () => {
    haptics.soft();
    swipeableRef.current?.close();
    onEdit(habit);
  };

  const renderRightActions = () => (
    <View style={styles.swipeActions}>
      <Pressable style={styles.editBtn} onPress={handleEdit}>
        <Edit2 color={theme.colors.dark.textPrimary} size={16} />
      </Pressable>
      <Pressable
        style={styles.deleteBtn}
        onPress={() => {
          haptics.warning();
          onDelete(habit.id);
        }}
      >
        <Trash2 color={theme.colors.dark.textPrimary} size={16} />
      </Pressable>
    </View>
  );

  return (
    <Swipeable
      ref={swipeableRef}
      renderRightActions={renderRightActions}
      overshootRight={false}
    >
      <Animated.View style={styles.card}>
        <View style={styles.header}>
          <View style={[styles.iconBadge, { backgroundColor: `${typeColor}20` }]}>
            <Icon size={12} color={typeColor} strokeWidth={1.9} />
          </View>

          <View style={styles.headerContent}>
            <View style={styles.titleRow}>
              <Text style={styles.title} numberOfLines={1}>
                {habit.title}
              </Text>

              <Pressable onPress={toggleReminder} hitSlop={10} style={styles.reminderToggleBtn}>
                <Bell
                  size={12}
                  color={reminderOpen || reminderEnabled ? typeColor : theme.colors.dark.textHint}
                />
                <Animated.View style={chevronStyle}>
                  <ChevronDown
                    size={14}
                    color={reminderOpen || reminderEnabled ? typeColor : theme.colors.dark.textHint}
                    strokeWidth={2.4}
                  />
                </Animated.View>
              </Pressable>
            </View>

            <View style={styles.metaRow}>
              <View style={[styles.typePill, { borderColor: `${typeColor}44` }]}> 
                <TypeIcon size={10} color={typeColor} strokeWidth={2} />
                <Text style={[styles.typePillText, { color: typeColor }]}> 
                  {TYPE_META[habitType].label}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {habitType === "timer" ? (
          <HabitTimerLaunch habit={habit} />
        ) : habitType === "counter" ? (
          <HabitCounterBody
            habit={habit}
            onComplete={handleComplete}
            onUncomplete={handleUncomplete}
            onCountUpdate={(wk, di, cnt) => onCountUpdate?.(habit.id, wk, di, cnt)}
          />
        ) : null}

        <View style={styles.weekPanel}>
          <View style={styles.weekRow}>
            {DAYS.map((day, index) => (
              <WeekCell
                key={day}
                label={day}
                checked={checkedDays.includes(index)}
                today={index === todayIndex}
                disabled={habitType === "check" ? index !== todayIndex : true}
                accentColor={typeColor}
                onPress={() => toggleDay(index)}
              />
            ))}
          </View>
        </View>

        {reminderOpen && (
          <>
            <View style={styles.reminderRow}>
              <View style={styles.reminderLeft}>
                <Bell size={12} color={reminderEnabled ? typeColor : theme.colors.dark.textHint} />
                <View>
                  <Text
                    style={[
                      styles.reminderLabel,
                      reminderEnabled && { color: typeColor },
                    ]}
                  >
                    Reminder
                  </Text>
                </View>
              </View>

              <Switch
                value={reminderEnabled}
                onValueChange={(value) => {
                  haptics.soft();
                  setReminderEnabled(value);
                }}
                trackColor={{
                  false: theme.colors.dark.trackInactive,
                  true: typeColor,
                }}
                thumbColor={theme.colors.white}
                style={styles.switch}
              />
            </View>

            {reminderEnabled && (
              <>
                <View style={styles.reminderTimeRow}>
                  <View style={styles.timePill}>
                    <Pressable
                      style={styles.timeArrowBtn}
                      onPress={() => setReminderHour((h) => (h === 1 ? 12 : h - 1))}
                    >
                      <ChevronDown color={theme.colors.dark.iconMuted} size={12} />
                    </Pressable>
                    <Text style={styles.timeNum}>{String(reminderHour).padStart(2, "0")}</Text>
                    <Pressable
                      style={styles.timeArrowBtn}
                      onPress={() => setReminderHour((h) => (h === 12 ? 1 : h + 1))}
                    >
                      <ChevronUp color={theme.colors.dark.iconMuted} size={12} />
                    </Pressable>
                    <Text style={styles.timeDot}>:</Text>
                    <Pressable
                      style={styles.timeArrowBtn}
                      onPress={() => setReminderMinute((m) => (m - 5 + 60) % 60)}
                    >
                      <ChevronDown color={theme.colors.dark.iconMuted} size={12} />
                    </Pressable>
                    <Text style={styles.timeNum}>{String(reminderMinute).padStart(2, "0")}</Text>
                    <Pressable
                      style={styles.timeArrowBtn}
                      onPress={() => setReminderMinute((m) => (m + 5) % 60)}
                    >
                      <ChevronUp color={theme.colors.dark.iconMuted} size={12} />
                    </Pressable>
                    <Pressable
                      style={styles.ampm}
                      onPress={() => setReminderAmPm((v) => (v === "AM" ? "PM" : "AM"))}
                    >
                      <Text style={styles.ampmText}>{reminderAmPm}</Text>
                    </Pressable>
                  </View>
                </View>

                <View style={styles.scheduleRow}>
                  {SCHEDULE_OPTIONS.map((opt) => {
                    const active = reminderSchedule.includes(opt);
                    return (
                      <Pressable
                        key={opt}
                        style={[
                          styles.scheduleChip,
                          active && {
                            backgroundColor: typeColor,
                            borderColor: typeColor,
                          },
                        ]}
                        onPress={() => toggleSchedule(opt)}
                      >
                        <Text style={[styles.scheduleChipText, active && styles.scheduleChipTextActive]}>
                          {opt}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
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
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
  },

  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 10,
  },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: 9,
    justifyContent: "center",
    alignItems: "center",
  },
  headerContent: {
    flex: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    color: theme.colors.dark.textBright,
    fontSize: 13,
    fontWeight: "700",
    flex: 1,
    letterSpacing: 0.1,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 5,
  },
  typePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  typePillText: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  reminderToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 10,
  },

  weekPanel: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: theme.colors.dark.surfaceSubtle,
  },
  weekRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  weekItem: {
    alignItems: "center",
    width: 36,
  },
  weekCell: {
    width: 32,
    height: 32,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
    backgroundColor: theme.colors.dark.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  weekCellDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.dark.textHint,
  },
  weekCellDisabled: {
    opacity: 0.86,
  },
  weekCellLabel: {
    color: theme.colors.dark.textHint,
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 0.2,
    marginTop: 5,
  },
  weekCellLabelActive: {
    color: theme.colors.dark.textSecondary,
  },
  weekCellLabelMuted: {
    opacity: 0.55,
  },

  reminderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 10,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: theme.colors.dark.surfaceSubtle,
  },
  reminderLeft: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    flex: 1,
  },
  reminderLabel: {
    color: theme.colors.dark.textHint,
    fontSize: 11,
    fontWeight: "600",
  },
  reminderTimeRow: {
    marginTop: 10,
  },
  timePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: theme.colors.dark.divider,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
    alignSelf: "flex-start",
  },
  timeArrowBtn: {
    width: 22,
    height: 22,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.dark.surfaceElevated,
  },
  timeNum: {
    color: theme.colors.dark.textBright,
    fontSize: 12,
    fontWeight: "700",
    minWidth: 16,
    textAlign: "center",
  },
  timeDot: {
    color: theme.colors.dark.textHint,
    fontSize: 12,
    fontWeight: "700",
  },
  ampm: {
    backgroundColor: theme.colors.dark.border,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 4,
    marginLeft: 2,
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

  scheduleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 10,
  },
  scheduleChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
  },
  scheduleChipText: {
    color: theme.colors.dark.textHint,
    fontSize: 10,
    fontWeight: "700",
  },
  scheduleChipTextActive: {
    color: theme.colors.white,
    fontWeight: "700",
  },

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



