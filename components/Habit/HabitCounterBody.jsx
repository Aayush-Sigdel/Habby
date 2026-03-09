/**
 * HabitCounterBody
 * Inline counter for counter-type habits.
 * – +/– buttons update count; reaching target marks the day done.
 * – Collapsible "Remind me every …" interval picker below the counter.
 * – Persists count per day via onCountUpdate callback.
 */
import React, { useState, useCallback, useEffect, useRef } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Switch,
  Vibration,
} from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withSpring,
  FadeIn,
} from "react-native-reanimated";
import { Plus, Minus, Check, Bell, Clock } from "lucide-react-native";
import { getWeekKey } from "../../contexts/AppContext";
import theme from "../../constants/theme";

const COUNTER_COLOR = "#9B59B6";

const INTERVAL_OPTIONS = [
  { label: "Off", value: 0 },
  { label: "30 min", value: 30 },
  { label: "1 hr", value: 60 },
  { label: "2 hr", value: 120 },
  { label: "3 hr", value: 180 },
  { label: "4 hr", value: 240 },
];

const ProgressBar = ({ pct }) => (
  <View style={styles.progressTrack}>
    <View
      style={[
        styles.progressFill,
        { width: `${Math.min(pct, 100)}%`, backgroundColor: COUNTER_COLOR },
      ]}
    />
  </View>
);

const HabitCounterBody = ({ habit, onComplete, onUncomplete, onCountUpdate }) => {
  const weekKey = getWeekKey();
  const todayIndex =
    new Date().getDay() === 0 ? 6 : new Date().getDay() - 1;

  const target = habit.counterTarget || 8;
  const unit = habit.counterUnit || "times";
  const [count, setCount] = useState(
    habit.counters?.[weekKey]?.[todayIndex] || 0,
  );
  const [reminderOn, setReminderOn] = useState(false);
  const [intervalMinutes, setIntervalMinutes] = useState(60);

  const isComplete = count >= target;
  const pct = (count / target) * 100;

  // Spring scale animation on button press
  const scaleVal = useSharedValue(1);
  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleVal.value }],
  }));

  const pop = () => {
    scaleVal.value = withSequence(
      withSpring(1.18, { damping: 10 }),
      withSpring(1, { damping: 12 }),
    );
  };

  const adjust = useCallback(
    (delta) => {
      setCount((prev) => {
        const next = Math.max(0, Math.min(prev + delta, target));
        onCountUpdate?.(weekKey, todayIndex, next);
        return next;
      });
      pop();
    },
    [target, weekKey, todayIndex],
  );

  // Track previous isComplete so we only react to transitions, not initial state
  const prevIsComplete = useRef(isComplete);

  useEffect(() => {
    const wasComplete = prevIsComplete.current;
    prevIsComplete.current = isComplete;

    if (isComplete && !wasComplete) {
      // Just crossed the threshold → celebrate + mark done
      Vibration.vibrate([0, 80, 60, 80]);
      onComplete?.();
    } else if (!isComplete && wasComplete) {
      // Dropped back below target → un-mark today
      onUncomplete?.();
    }
  }, [isComplete]);

  return (
    <Animated.View entering={FadeIn.duration(250)} style={styles.wrapper}>
      {/* ── Counter row ── */}
      <View style={styles.counterRow}>
        {/* Decrement */}
        <Pressable
          style={[styles.btn, count === 0 && styles.btnDisabled]}
          onPress={() => adjust(-1)}
          disabled={count === 0}
        >
          <Minus
            size={16}
            color={
              count === 0
                ? theme.colors.dark.textHint
                : theme.colors.dark.textSecondary
            }
            strokeWidth={2.5}
          />
        </Pressable>

        {/* Count display */}
        <Animated.View style={[styles.display, scaleStyle]}>
          <Text
            style={[
              styles.count,
              { color: isComplete ? COUNTER_COLOR : theme.colors.dark.textBright },
            ]}
          >
            {count}
            <Text style={styles.target}>
              /{target}
            </Text>
          </Text>
          <Text style={styles.unitText}>{unit}</Text>
        </Animated.View>

        {/* Increment */}
        <Pressable
          style={[
            styles.btn,
            { backgroundColor: COUNTER_COLOR + "15" },
            isComplete && styles.btnDisabled,
          ]}
          onPress={() => adjust(1)}
          disabled={isComplete}
        >
          <Plus
            size={16}
            color={isComplete ? theme.colors.dark.textHint : COUNTER_COLOR}
            strokeWidth={2.5}
          />
        </Pressable>
      </View>

      {/* ── Progress bar ── */}
      <ProgressBar pct={pct} />

      {/* ── Complete chip ── */}
      {isComplete && (
        <Animated.View entering={FadeIn.duration(300)} style={styles.chip}>
          <Check size={10} color={COUNTER_COLOR} strokeWidth={3} />
          <Text style={styles.chipText}>Done!</Text>
        </Animated.View>
      )}

      {/* ── Interval reminder ── */}
      <View style={styles.reminderHeader}>
        <View style={styles.reminderLeft}>
          <Bell size={10} color={reminderOn ? COUNTER_COLOR : theme.colors.dark.textHint} />
          <Text
            style={[
              styles.reminderLabel,
              reminderOn && { color: COUNTER_COLOR },
            ]}
          >
            Remind every
          </Text>
        </View>
        <Switch
          value={reminderOn}
          onValueChange={setReminderOn}
          trackColor={{
            false: theme.colors.dark.trackInactive,
            true: COUNTER_COLOR,
          }}
          thumbColor={theme.colors.white}
          style={styles.switch}
        />
      </View>

      {reminderOn && (
        <View style={styles.intervalRow}>
          {INTERVAL_OPTIONS.map(({ label, value }) => {
            const active = intervalMinutes === value;
            return (
              <Pressable
                key={value}
                onPress={() => setIntervalMinutes(value)}
                style={[
                  styles.chip2,
                  active && {
                    backgroundColor: COUNTER_COLOR,
                    borderColor: COUNTER_COLOR,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chip2Text,
                    active && { color: theme.colors.white },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </Animated.View>
  );
};

export default HabitCounterBody;

const styles = StyleSheet.create({
  wrapper: { marginBottom: 4 },

  counterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },
  btn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
    justifyContent: "center",
    alignItems: "center",
  },
  btnDisabled: { opacity: 0.35 },

  display: { alignItems: "center" },
  count: { fontSize: 22, fontWeight: "800", lineHeight: 26 },
  target: {
    fontSize: 13,
    color: theme.colors.dark.textMuted,
    fontWeight: "600",
  },
  unitText: {
    fontSize: 9,
    color: theme.colors.dark.textHint,
    fontWeight: "600",
    marginTop: 1,
    letterSpacing: 0.3,
  },

  /* Progress */
  progressTrack: {
    height: 4,
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderRadius: 2,
    overflow: "hidden",
    marginTop: 8,
    marginBottom: 2,
  },
  progressFill: { height: "100%", borderRadius: 2 },

  /* Complete chip */
  chip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    marginTop: 4,
  },
  chipText: {
    color: COUNTER_COLOR,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.3,
  },

  /* Reminder */
  reminderHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: theme.colors.dark.surfaceSubtle,
  },
  reminderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  reminderLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: theme.colors.dark.textHint,
  },
  switch: {
    transform: [{ scaleX: 0.72 }, { scaleY: 0.72 }],
  },

  /* Interval chips */
  intervalRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
    marginTop: 6,
  },
  chip2: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
    backgroundColor: theme.colors.dark.surfaceSubtle,
  },
  chip2Text: {
    fontSize: 10,
    fontWeight: "700",
    color: theme.colors.dark.textHint,
  },
});
