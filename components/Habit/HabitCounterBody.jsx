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
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Plus, Minus, Check } from "lucide-react-native";
import { getWeekKey } from "../../contexts/AppContext";
import theme from "../../constants/theme";
import { haptics } from "../../utils/haptics";

const COUNTER_COLOR = "#9B59B6";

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
  const countRef = useRef(habit.counters?.[weekKey]?.[todayIndex] || 0);

  const isComplete = count >= target;
  const pct = (count / target) * 100;

  useEffect(() => {
    const nextCount = habit.counters?.[weekKey]?.[todayIndex] || 0;
    setCount(nextCount);
    countRef.current = nextCount;
  }, [habit.counters, weekKey, todayIndex]);

  useEffect(() => {
    countRef.current = count;
  }, [count]);

  const adjust = useCallback(
    (delta) => {
      const prev = countRef.current;
      const next = Math.max(0, Math.min(prev + delta, target));
      if (next === prev) return;

      haptics.selection();
      setCount(next);
      onCountUpdate?.(weekKey, todayIndex, next);
    },
    [target, weekKey, todayIndex, onCountUpdate],
  );

  // Track previous isComplete so we only react to transitions, not initial state
  const prevIsComplete = useRef(isComplete);

  useEffect(() => {
    const wasComplete = prevIsComplete.current;
    prevIsComplete.current = isComplete;

    if (isComplete && !wasComplete) {
      // Just crossed the threshold → celebrate + mark done
      onComplete?.();
    } else if (!isComplete && wasComplete) {
      // Dropped back below target → un-mark today
      onUncomplete?.();
    }
  }, [isComplete]);

  return (
    <Animated.View entering={FadeIn.duration(180)} style={styles.wrapper}>
      <View style={styles.counterRow}>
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

        <View style={styles.display}>
          <View style={styles.countRow}>
            <Text
              style={[
                styles.countValue,
                { color: isComplete ? COUNTER_COLOR : theme.colors.dark.textBright },
              ]}
            >
              {count}
            </Text>
            <Text style={styles.countSlash}>/</Text>
            <Text style={styles.targetValue}>{target}</Text>
          </View>
          <Text style={styles.unitLabel}>{unit}</Text>
          <ProgressBar pct={pct} />
        </View>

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

      <View style={styles.metaRow}>
        {isComplete ? (
          <Animated.View entering={FadeIn.duration(220)} style={styles.chip}>
            <Check size={10} color={COUNTER_COLOR} strokeWidth={3} />
            <Text style={styles.chipText}>Target done</Text>
          </Animated.View>
        ) : (
          <Text style={styles.remainingText}>{Math.max(target - count, 0)} left today</Text>
        )}
      </View>
    </Animated.View>
  );
};

export default HabitCounterBody;

const styles = StyleSheet.create({
  wrapper: { marginBottom: 2 },

  counterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  btn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
    justifyContent: "center",
    alignItems: "center",
  },
  btnDisabled: { opacity: 0.35 },

  display: { flex: 1 },
  countRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 4,
  },
  countValue: {
    fontSize: 22,
    fontWeight: "800",
    lineHeight: 24,
  },
  countSlash: {
    fontSize: 14,
    color: theme.colors.dark.textHint,
    fontWeight: "700",
    marginBottom: 1,
  },
  targetValue: {
    fontSize: 14,
    color: theme.colors.dark.textMuted,
    fontWeight: "700",
    marginBottom: 1,
  },
  unitLabel: {
    fontSize: 10,
    color: theme.colors.dark.textHint,
    fontWeight: "600",
    marginTop: 1,
  },

  /* Progress */
  progressTrack: {
    height: 5,
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderRadius: 3,
    overflow: "hidden",
    marginTop: 6,
  },
  progressFill: { height: "100%", borderRadius: 3 },

  metaRow: {
    marginTop: 7,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  remainingText: {
    color: theme.colors.dark.textHint,
    fontSize: 10,
    fontWeight: "600",
  },

  /* Complete chip */
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  chipText: {
    color: COUNTER_COLOR,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
});
