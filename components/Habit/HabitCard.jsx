import React, { useEffect, useRef, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Switch,
  TouchableOpacity,
  Alert,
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
  Activity, Heart, Star, Target, Zap, Coffee, Dumbbell, BookOpen, Music, Camera,
  Trash2,
  Edit2,
  Bell,
  ChevronUp,
  ChevronDown,
  Timer,
  Hash,
  CheckSquare,
  GripVertical,
  ArrowUp,
  ArrowDown,
} from "lucide-react-native";
import { getWeekKey } from "../../contexts/AppContext";
import theme from "../../constants/theme";
import HabitTimerLaunch from "./HabitTimerLaunch";
import HabitCounterBody from "./HabitCounterBody";
import { haptics } from "../../utils/haptics";

const TYPE_META = {
  check: { Icon: CheckSquare, color: theme.colors.accent, label: "CHECK" },
  timer: { Icon: Timer, color: theme.colors.primary, label: "TIMER" },
  counter: { Icon: Hash, color: "#9B59B6", label: "COUNTER" },
};

const HABIT_ICONS = {
  flower: Flower2,
  activity: Activity,
  heart: Heart,
  star: Star,
  target: Target,
  zap: Zap,
  coffee: Coffee,
  dumbbell: Dumbbell,
  book: BookOpen,
  music: Music,
  camera: Camera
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
          today && { borderColor: accentColor },
          checked && {
            backgroundColor: accentColor,
            borderColor: theme.colors.textPrimary,
          },
          disabled && !checked && styles.weekCellDisabled,
          animatedStyle,
        ]}
      >
        {checked ? (
          <Check color={theme.colors.surface} size={14} strokeWidth={4} />
        ) : (
          <View
            style={[
              styles.weekCellDot,
              today && { backgroundColor: accentColor },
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
        {label.toUpperCase()}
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
  drag,
  isActive,
  onSwipeableWillOpen,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
}) => {
  const weekKey = getWeekKey();
  const todayIndex = getTodayIndex();
  const habitType = habit.habitType || "check";
  const { Icon: TypeIcon, color: typeColor } = TYPE_META[habitType] || TYPE_META.check;

  const [checkedDays, setCheckedDays] = useState(habit.checkedDays?.[weekKey] || []);

  const swipeableRef = useRef(null);
  const Icon = HABIT_ICONS[habit.iconName] || Flower2;

  useEffect(() => {
    setCheckedDays(habit.checkedDays?.[weekKey] || []);
  }, [habit.checkedDays, weekKey]);

  const toggleDay = (dayIndex) => {
    if (dayIndex !== todayIndex) return;
    const wasChecked = checkedDays.includes(dayIndex);
    const next = wasChecked
      ? checkedDays.filter((d) => d !== dayIndex)
      : [...checkedDays, dayIndex];

    setCheckedDays(next);
    onToggleDay?.(habit.id, weekKey, next, dayIndex, !wasChecked);
    if (wasChecked) haptics.soft();
    else haptics.success();
  };

  const handleComplete = () => {
    if (!checkedDays.includes(todayIndex)) {
      const next = [...checkedDays, todayIndex];
      setCheckedDays(next);
      onToggleDay?.(habit.id, weekKey, next, todayIndex, true);
      haptics.success();
    }
  };

  const handleUncomplete = () => {
    const next = checkedDays.filter((d) => d !== todayIndex);
    setCheckedDays(next);
    onToggleDay?.(habit.id, weekKey, next, todayIndex, false);
    haptics.soft();
  };

  const handleEdit = () => {
    haptics.soft();
    swipeableRef.current?.close();
    onEdit(habit);
  };

  const handleDelete = () => {
    haptics.warning();
    swipeableRef.current?.close();
    Alert.alert(
      "Delete Habit",
      "Are you sure you want to delete this habit?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => onDelete(habit.id) }
      ]
    );
  };

  const renderLeftActions = () => (
    <View style={styles.leftSwipeActions}>
      <View style={styles.moveVerticalBox}>
        <Pressable 
          style={styles.moveBtnVertical} 
          onPress={() => { swipeableRef.current?.close(); onMoveUp?.(); }}
          disabled={!canMoveUp}
        >
          <ArrowUp color={canMoveUp ? theme.colors.surface : "rgba(255,255,255,0.3)"} size={18} strokeWidth={3} />
        </Pressable>
        <View style={styles.moveDivider} />
        <Pressable 
          style={styles.moveBtnVertical} 
          onPress={() => { swipeableRef.current?.close(); onMoveDown?.(); }}
          disabled={!canMoveDown}
        >
          <ArrowDown color={canMoveDown ? theme.colors.surface : "rgba(255,255,255,0.3)"} size={18} strokeWidth={3} />
        </Pressable>
      </View>
    </View>
  );

  const renderRightActions = () => (
    <View style={styles.swipeActions}>
      <Pressable style={styles.editBtn} onPress={handleEdit}>
        <Edit2 color={theme.colors.surface} size={18} strokeWidth={3} />
      </Pressable>
      <Pressable style={styles.deleteBtn} onPress={handleDelete}>
        <Trash2 color={theme.colors.surface} size={18} strokeWidth={3} />
      </Pressable>
    </View>
  );

  return (
    <Swipeable
      ref={swipeableRef}
      renderLeftActions={renderLeftActions}
      renderRightActions={renderRightActions}
      overshootLeft={false}
      overshootRight={false}
      onSwipeableWillOpen={() => onSwipeableWillOpen?.(swipeableRef.current)}
    >
      <Animated.View style={styles.card}>
        <View style={styles.header}>
          <View style={[styles.iconBadge, { backgroundColor: typeColor }]}>
            <Icon size={18} color={theme.colors.surface} strokeWidth={2.5} />
          </View>

          <View style={styles.headerContent}>
            <View style={styles.titleRow}>
              <Text style={styles.title} numberOfLines={1}>
                {habit.title.toUpperCase()}
              </Text>

              {drag && (
                <TouchableOpacity onLongPress={drag} delayLongPress={50} style={styles.dragHandle}>
                  <GripVertical color={theme.colors.textSecondary} size={20} strokeWidth={2.5} />
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.metaRow}>
              <View style={[styles.typePill, { borderColor: typeColor }]}> 
                <TypeIcon size={12} color={typeColor} strokeWidth={2.5} />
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
      </Animated.View>
    </Swipeable>
  );
};

export default HabitCard;

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 0,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  cardActive: {
    opacity: 0.9,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  dragHandle: {
    padding: 4,
    marginLeft: 4,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 12,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 3,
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
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: "900",
    flex: 1,
    letterSpacing: 0.5,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  typePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 2,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  typePillText: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  iconActionBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: theme.colors.surfaceMuted,
  },
  reminderToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 8,
  },

  weekPanel: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 2,
    borderTopColor: theme.colors.surfaceMuted,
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
    borderRadius: 8,
    borderWidth: 2,
    borderColor: theme.colors.surfaceMuted,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 3,
  },
  weekCellDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.surfaceMuted,
  },
  weekCellDisabled: {
    opacity: 0.6,
  },
  weekCellLabel: {
    color: theme.colors.textSecondary,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
    marginTop: 4,
  },
  weekCellLabelActive: {
    color: theme.colors.textPrimary,
  },
  weekCellLabelMuted: {
    opacity: 0.5,
  },

  reminderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 12,
    marginTop: 12,
    borderTopWidth: 2,
    borderTopColor: theme.colors.surfaceMuted,
  },
  reminderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  reminderLabel: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  reminderTimeRow: {
    marginTop: 10,
  },
  timePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignSelf: "flex-start",
  },
  timeArrowBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  timeNum: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "900",
    minWidth: 20,
    textAlign: "center",
  },
  timeDot: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "900",
  },
  ampm: {
    backgroundColor: theme.colors.textPrimary,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginLeft: 6,
    transform: [{ rotate: "2deg" }],
  },
  ampmText: {
    color: theme.colors.surface,
    fontSize: 10,
    fontWeight: "900",
  },
  switch: {
    transform: [{ scaleX: 0.75 }, { scaleY: 0.75 }],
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
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.surfaceMuted,
  },
  scheduleChipText: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  scheduleChipTextActive: {
    color: theme.colors.surface,
    fontWeight: "900",
  },
/* ---- Swipe Actions ---- */
leftSwipeActions: {
  marginRight: 8,
  borderRadius: 14,
  overflow: "hidden",
  borderWidth: 2,
  borderColor: theme.colors.textPrimary,
  borderBottomWidth: 4,
  backgroundColor: theme.colors.textPrimary,
},
moveVerticalBox: {
  width: 50,
  flex: 1,
  flexDirection: "column",
},
moveBtnVertical: {
  flex: 1,
  justifyContent: "center",
  alignItems: "center",
},
moveDivider: {
  height: 2,
  backgroundColor: "rgba(255,255,255,0.1)",
  marginHorizontal: 8,
},
swipeActions: {
  flexDirection: "row",
  alignItems: "stretch",
  marginBottom: 0,
  marginLeft: 8,
  borderRadius: 14,
  overflow: "hidden",
  borderWidth: 2,
  borderColor: theme.colors.textPrimary,
  borderBottomWidth: 4,
},
editBtn: {
    backgroundColor: theme.colors.textPrimary,
    justifyContent: "center",
    alignItems: "center",
    width: 50,
  },
  deleteBtn: {
    backgroundColor: theme.colors.danger,
    justifyContent: "center",
    alignItems: "center",
    width: 50,
  },
});
