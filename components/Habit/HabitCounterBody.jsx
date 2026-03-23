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
            size={18}
            color={
              count === 0
                ? theme.colors.textSecondary
                : theme.colors.textPrimary
            }
            strokeWidth={3}
          />
        </Pressable>

        <View style={styles.display}>
          <View style={styles.countRow}>
            <Text
              style={[
                styles.countValue,
                { color: isComplete ? COUNTER_COLOR : theme.colors.textPrimary },
              ]}
            >
              {count}
            </Text>
            <Text style={styles.countSlash}>/</Text>
            <Text style={styles.targetValue}>{target}</Text>
          </View>
          <Text style={styles.unitLabel}>{unit.toUpperCase()}</Text>
          <ProgressBar pct={pct} />
        </View>

        <Pressable
          style={[
            styles.btn,
            { backgroundColor: COUNTER_COLOR + "15", borderColor: COUNTER_COLOR },
            isComplete && styles.btnDisabled,
          ]}
          onPress={() => adjust(1)}
          disabled={isComplete}
        >
          <Plus
            size={18}
            color={isComplete ? theme.colors.textSecondary : COUNTER_COLOR}
            strokeWidth={3}
          />
        </Pressable>
      </View>

      <View style={styles.metaRow}>
        {isComplete ? (
          <Animated.View entering={FadeIn.duration(220)} style={styles.chip}>
            <Check size={12} color={COUNTER_COLOR} strokeWidth={4} />
            <Text style={styles.chipText}>TARGET DONE</Text>
          </Animated.View>
        ) : (
          <Text style={styles.remainingText}>{Math.max(target - count, 0)} LEFT TODAY</Text>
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
    gap: 12,
  },
  btn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    justifyContent: "center",
    alignItems: "center",
  },
  btnDisabled: { opacity: 0.5 },

  display: { flex: 1 },
  countRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 4,
  },
  countValue: {
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 26,
    letterSpacing: -0.5,
  },
  countSlash: {
    fontSize: 16,
    color: theme.colors.textSecondary,
    fontWeight: "900",
    marginBottom: 2,
  },
  targetValue: {
    fontSize: 16,
    color: theme.colors.textSecondary,
    fontWeight: "900",
    marginBottom: 2,
  },
  unitLabel: {
    fontSize: 10,
    color: theme.colors.textSecondary,
    fontWeight: "900",
    marginTop: 2,
    letterSpacing: 0.5,
  },

  /* Progress */
  progressTrack: {
    height: 8,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 4,
    overflow: "hidden",
    marginTop: 8,
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
  },
  progressFill: { height: "100%", borderRadius: 0, borderRightWidth: 1.5, borderColor: theme.colors.textPrimary },

  metaRow: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  remainingText: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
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
    fontWeight: "900",
    letterSpacing: 0.5,
  },
});
