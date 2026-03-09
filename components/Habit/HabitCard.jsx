import React, { useState, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Switch,
} from "react-native";

import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
  LinearTransition,
  interpolate,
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

const TYPE_META = {
  check:   { Icon: CheckSquare, color: theme.colors.accent, label: "Check" },
  timer:   { Icon: Timer,       color: "#3FC1C9",           label: "Timer" },
  counter: { Icon: Hash,        color: "#9B59B6",           label: "Counter" },
};

const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const SCHEDULE_OPTIONS = ["Daily", "Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];


// Today's day index (0=Mon .. 6=Sun)
const getTodayIndex = () => {
  const d = new Date().getDay();
  return d === 0 ? 6 : d - 1;
};

// ─── DAY CIRCLE ───────────────────────────────────────────────────────────────
const DayCircle = ({ dayLabel, isChecked, onPress, disabled, checkedColor }) => {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const handlePress = () => {
    if (disabled) return;
    scale.value = withSequence(
      withSpring(0.75, { damping: 12 }),
      withSpring(1, { damping: 10, stiffness: 200 }),
    );
    onPress();
  };
  const fillColor = checkedColor || theme.colors.accent;
  return (
    <Pressable onPress={handlePress} disabled={disabled}>
      <Animated.View style={[styles.circle, animatedStyle, isChecked && { backgroundColor: fillColor, borderColor: fillColor }, disabled && !isChecked && styles.circleDisabled]}>
        {isChecked
          ? <Check color={theme.colors.white} size={11} strokeWidth={3.5} />
          : <Text style={[styles.dayLabel, disabled && { opacity: 0.35 }]}>{dayLabel}</Text>
        }
      </Animated.View>
    </Pressable>
  );
};

// ─── HABIT CARD ───────────────────────────────────────────────────────────────
const HabitCard = ({ habit, onDelete, onEdit, onToggleDay, onCountUpdate }) => {
  const weekKey = getWeekKey();
  const todayIndex = getTodayIndex();
  const habitType = habit.habitType || "check";
  const { Icon: TypeIcon, color: typeColor } = TYPE_META[habitType] || TYPE_META.check;

  const [checkedDays, setCheckedDays] = useState(habit.checkedDays?.[weekKey] || []);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderHour, setReminderHour] = useState(8);
  const [reminderMinute, setReminderMinute] = useState(0);
  const [reminderAmPm, setReminderAmPm] = useState("AM");
  const [reminderSchedule, setReminderSchedule] = useState(["Daily"]);
  const [reminderOpen, setReminderOpen] = useState(false);
  const chevronRotation = useSharedValue(0);
  const swipeableRef = useRef(null);
  const Icon = habit.icon || Flower2;
  const isTodayDone = checkedDays.includes(todayIndex);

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
      const next = prev.includes(dayIndex) ? prev.filter((d) => d !== dayIndex) : [...prev, dayIndex];
      onToggleDay?.(habit.id, weekKey, next);
      return next;
    });
  };

  const handleComplete = () => {
    if (!checkedDays.includes(todayIndex)) {
      const next = [...checkedDays, todayIndex];
      setCheckedDays(next);
      onToggleDay?.(habit.id, weekKey, next);
    }
  };

  const handleUncomplete = () => {
    const next = checkedDays.filter((d) => d !== todayIndex);
    setCheckedDays(next);
    onToggleDay?.(habit.id, weekKey, next);
  };

  const toggleSchedule = (option) => {
    if (option === "Daily") { setReminderSchedule(["Daily"]); return; }
    setReminderSchedule((prev) => {
      const without = prev.filter((s) => s !== "Daily");
      return without.includes(option)
        ? without.filter((s) => s !== option) || ["Daily"]
        : [...without, option];
    });
  };

  const handleEdit = () => { swipeableRef.current?.close(); onEdit(habit); };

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
          <View style={[styles.iconBadge, { backgroundColor: typeColor + "18" }]}>
            <Icon size={13} color={typeColor} strokeWidth={1.8} />
          </View>
          <Text style={styles.title} numberOfLines={1}>{habit.title}</Text>

          {/* Type pill */}
          <View style={[styles.typePill, { borderColor: typeColor + "40" }]}>
            <TypeIcon size={10} color={typeColor} strokeWidth={2} />
            <Text style={[styles.typePillText, { color: typeColor }]}>{TYPE_META[habitType].label}</Text>
          </View>

          {/* Tap-to-check for check type */}
          {habitType === "check" && (
            <Pressable
              onPress={() => toggleDay(todayIndex)}
              style={[styles.todayDot, isTodayDone && styles.todayDotDone]}
              hitSlop={8}
            >
              {isTodayDone && <Check size={12} color={theme.colors.white} strokeWidth={3} />}
            </Pressable>
          )}

          {/* Reminder toggle chevron — only for check habits */}
          {habitType === "check" && (
            <Pressable onPress={toggleReminder} hitSlop={10} style={styles.chevronBtn}>
              <Animated.View style={chevronStyle}>
                <ChevronDown size={15} color={reminderOpen ? theme.colors.dark.textSecondary : theme.colors.dark.textHint} strokeWidth={2.5} />
              </Animated.View>
            </Pressable>
          )}
        </View>

        {/* ── Type body ── */}
        {habitType === "timer" ? (
          <HabitTimerLaunch habit={habit} />
        ) : habitType === "counter" ? (
          <HabitCounterBody
            habit={habit}
            onComplete={handleComplete}
            onUncomplete={handleUncomplete}
            onCountUpdate={(wk, di, cnt) => onCountUpdate?.(habit.id, wk, di, cnt)}
          />
        ) : (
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
        )}

        {/* ── Weekly completion row (timer + counter — read-only circles) ── */}
        {habitType !== "check" && (
          <View style={styles.daysRow}>
            {DAYS.map((day, i) => (
              <DayCircle
                key={i}
                dayLabel={day}
                isChecked={checkedDays.includes(i)}
                onPress={() => {}}
                disabled={true}
                checkedColor={typeColor}
              />
            ))}
          </View>
        )}

        {/* ── Reminder (check habits only, collapsible) ── */}
        {habitType === "check" && reminderOpen && (
          <>
            <View style={styles.reminderRow}>
              <View style={styles.reminderLeft}>
                <Bell size={12} color={reminderEnabled ? theme.colors.dark.iconMuted : theme.colors.dark.textHint} />
                <Text style={[styles.reminderLabel, reminderEnabled && { color: theme.colors.dark.iconMuted }]}>Reminder</Text>
                {reminderEnabled && (
                  <View style={styles.timePill}>
                    <Pressable onPress={() => setReminderHour((h) => (h === 1 ? 12 : h - 1))}><ChevronDown color={theme.colors.dark.iconMuted} size={12} /></Pressable>
                    <Text style={styles.timeNum}>{String(reminderHour).padStart(2, "0")}</Text>
                    <Pressable onPress={() => setReminderHour((h) => (h === 12 ? 1 : h + 1))}><ChevronUp color={theme.colors.dark.iconMuted} size={12} /></Pressable>
                    <Text style={styles.timeDot}>:</Text>
                    <Pressable onPress={() => setReminderMinute((m) => (m - 5 + 60) % 60)}><ChevronDown color={theme.colors.dark.iconMuted} size={12} /></Pressable>
                    <Text style={styles.timeNum}>{String(reminderMinute).padStart(2, "0")}</Text>
                    <Pressable onPress={() => setReminderMinute((m) => (m + 5) % 60)}><ChevronUp color={theme.colors.dark.iconMuted} size={12} /></Pressable>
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
                    <Pressable key={opt} style={[styles.scheduleChip, active && styles.scheduleChipActive]} onPress={() => toggleSchedule(opt)}>
                      <Text style={[styles.scheduleChipText, active && styles.scheduleChipTextActive]}>{opt}</Text>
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

// ─── STYLES ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingTop: 13,
    paddingBottom: 13,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
  },

  /* Header */
  header: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  iconBadge: { width: 28, height: 28, borderRadius: 8, justifyContent: "center", alignItems: "center" },
  title: { color: theme.colors.dark.textBright, fontSize: 13, fontWeight: "700", flex: 1, letterSpacing: 0.1 },
  typePill: { flexDirection: "row", alignItems: "center", gap: 3, borderWidth: 1, borderRadius: 20, paddingHorizontal: 7, paddingVertical: 3 },
  typePillText: { fontSize: 9, fontWeight: "700", letterSpacing: 0.3 },
  todayDot: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: theme.colors.dark.border,
    backgroundColor: theme.colors.dark.surfaceSubtle,
    justifyContent: "center",
    alignItems: "center",
  },
  todayDotDone: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  chevronBtn: { padding: 2 },

  /* Day circles */
  daysRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  circle: { width: 32, height: 32, borderRadius: 16, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.dark.border, justifyContent: "center", alignItems: "center" },
  circleChecked: { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent },
  circleDisabled: { opacity: 0.35 },
  dayLabel: { color: theme.colors.dark.textHint, fontSize: 9, fontWeight: "700", letterSpacing: 0.3 },

  /* Reminder */
  reminderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 9, borderTopWidth: 1, borderTopColor: theme.colors.dark.surfaceSubtle },
  reminderLeft: { flexDirection: "row", alignItems: "center", gap: 5, flex: 1 },
  reminderLabel: { color: theme.colors.dark.textHint, fontSize: 11, fontWeight: "600" },
  timePill: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: theme.colors.dark.divider, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 3, marginLeft: 2 },
  timeNum: { color: theme.colors.dark.textBright, fontSize: 12, fontWeight: "700", minWidth: 14, textAlign: "center" },
  timeDot: { color: theme.colors.dark.textHint, fontSize: 12, fontWeight: "700" },
  ampm: { backgroundColor: theme.colors.dark.border, borderRadius: 4, paddingHorizontal: 4, paddingVertical: 1, marginLeft: 1 },
  ampmText: { color: theme.colors.dark.iconMuted, fontSize: 9, fontWeight: "800" },
  switch: { transform: [{ scaleX: 0.78 }, { scaleY: 0.78 }], marginLeft: 4 },

  /* Schedule chips */
  scheduleRow: { flexDirection: "row", flexWrap: "wrap", gap: 5, marginTop: 8 },
  scheduleChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.dark.border },
  scheduleChipActive: { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent },
  scheduleChipText: { color: theme.colors.dark.textHint, fontSize: 10, fontWeight: "600" },
  scheduleChipTextActive: { color: theme.colors.white, fontWeight: "700" },

  /* Weekly dots (timer + counter) */
  weeklyDots: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 6, marginTop: 8, marginBottom: 4 },
  weeklyDotItem: { alignItems: "center", gap: 3 },
  weeklyDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: theme.colors.dark.border },
  weeklyDotToday: { borderWidth: 1.5, borderColor: theme.colors.dark.textMuted, backgroundColor: "transparent" },
  weeklyDotDay: { color: theme.colors.dark.textHint, fontSize: 7, fontWeight: "700", letterSpacing: 0.2 },

  /* Swipe */
  swipeActions: { flexDirection: "row", alignItems: "stretch", marginBottom: 10, marginLeft: 6, borderRadius: 14, overflow: "hidden" },
  editBtn: { backgroundColor: theme.colors.dark.border, justifyContent: "center", alignItems: "center", width: 50 },
  deleteBtn: { backgroundColor: theme.colors.dark.surfaceSubtle, justifyContent: "center", alignItems: "center", width: 50 },
});



