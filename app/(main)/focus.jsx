import { useEffect, useState, useRef, useMemo } from "react";
import { View, Text, StyleSheet, Pressable, ImageBackground, useWindowDimensions } from "react-native";
import { Menu, MinusCircle, Pause, Play, PlusCircle } from "lucide-react-native";
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  interpolate,
  Extrapolation,
  runOnJS,
  withTiming,
} from "react-native-reanimated";
import { useAudioPlayer } from "expo-audio";
import * as ScreenOrientation from "expo-screen-orientation";
import ScreenWrapper from "../../components/Common/ScreenWrapper";
import AnimatedButton from "../../components/Button/Button";
import * as Haptics from "expo-haptics";
import { useRouter, useLocalSearchParams } from "expo-router";
import { SelectionBackgroundIcon } from "phosphor-react-native";
import { useAppContext } from "../../contexts/AppContext";
import theme from "../../constants/theme";

const ITEM_HEIGHT = 48;

// ── Animated progress dot ────────────────────────────────────────────────────
const AnimatedDot = ({ index, filledColor, animatedFilledCount }) => {
  const animStyle = useAnimatedStyle(() => {
    // fillLevel: 0 (empty) → 1 (fully filled) based on continuous count
    const fillLevel = interpolate(
      animatedFilledCount.value,
      [index, index + 1],
      [0, 1],
      Extrapolation.CLAMP,
    );
    return {
      transform: [{ scale: interpolate(fillLevel, [0, 1], [0.5, 1]) }],
      opacity: interpolate(fillLevel, [0, 1], [0.28, 1]),
      backgroundColor: fillLevel > 0.5 ? filledColor : theme.colors.dark.textMuted,
    };
  });
  return <Animated.View style={[styles.dot, animStyle]} />;
};
const LIST_HEIGHT = 144;
const HALF_LIST = (LIST_HEIGHT - ITEM_HEIGHT) / 2;
const LOOP_COUNT = 200; // Multiplies the array 200 times for infinite scroll
const FALLBACK_TASK = { id: "focus-fallback-custom", name: "Custom", focus: 25, break: 5 };

const normaliseTask = (task) => {
  const focus = Number(task?.focus);
  const breakMinutes = Number(task?.break);

  return {
    id: String(task?.id ?? FALLBACK_TASK.id),
    name:
      typeof task?.name === "string" && task.name.trim().length > 0
        ? task.name
        : FALLBACK_TASK.name,
    focus: Number.isFinite(focus) ? Math.max(1, Math.round(focus)) : FALLBACK_TASK.focus,
    break: Number.isFinite(breakMinutes)
      ? Math.max(1, Math.round(breakMinutes))
      : FALLBACK_TASK.break,
  };
};

const AnimatedTaskItem = ({ item, index, scrollY, onPress, textColor }) => {
  const inputRange = [
    (index - 1) * ITEM_HEIGHT,
    index * ITEM_HEIGHT,
    (index + 1) * ITEM_HEIGHT,
  ];

  const animatedTextStyle = useAnimatedStyle(() => {
    const scale = interpolate(
      scrollY.value,
      inputRange,
      [0.7, 1.2, 0.7],
      Extrapolation.CLAMP,
    );
    const opacity = interpolate(
      scrollY.value,
      inputRange,
      [0.4, 1, 0.4],
      Extrapolation.CLAMP,
    );

    return {
      transform: [{ scale }],
      opacity,
    };
  });

  const animatedLineStyle = useAnimatedStyle(() => {
    const width = interpolate(
      scrollY.value,
      inputRange,
      [0, 40, 0],
      Extrapolation.CLAMP,
    );
    const opacity = interpolate(
      scrollY.value,
      inputRange,
      [0, 1, 0],
      Extrapolation.CLAMP,
    );

    return {
      width,
      opacity,
      height: 2,
      backgroundColor: theme.colors.accent,
      borderRadius: 2,
    };
  });

  return (
    <Pressable style={styles.taskRow} onPress={() => onPress(index)}>
      <Animated.View style={animatedLineStyle} />
      <Animated.Text style={[styles.taskText, { color: textColor }, animatedTextStyle]}>
        {item.name}
      </Animated.Text>
      <Animated.View style={animatedLineStyle} />
    </Pressable>
  );
};





const FocusTimerLayout = () => {
  const router = useRouter();
  const { habitId, targetMinutes, habitTitle, routineName } = useLocalSearchParams();
  const habitIdRef = useRef(habitId || null);
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const {
    focusTasks,
    setFocusTasks,
    focusPreferences,
    selectedBackground,
    startTimer,
    updateTimerRemaining,
    updateTimerRunning,
    clearTimer,
    markHabitDayDone,
  } = useAppContext();

  // Dynamic colors: white on dark wallpaper overlay, brand colors on plain light bg
  const hasBackground = !!selectedBackground?.source;
  const textColor = hasBackground ? theme.colors.white : theme.colors.dark.textPrimary;
  const textSecondaryColor = hasBackground ? "rgba(255,255,255,0.7)" : theme.colors.dark.textSecondary;
  const textMutedColor = hasBackground ? "rgba(255,255,255,0.5)" : theme.colors.dark.textMuted;
  const iconColor = hasBackground ? theme.colors.white : theme.colors.dark.textPrimary;

  const safeFocusTasks = useMemo(() => {
    if (!Array.isArray(focusTasks) || focusTasks.length === 0) {
      return [{ ...FALLBACK_TASK }];
    }
    return focusTasks.map((task) => normaliseTask(task));
  }, [focusTasks]);

  // Build infinite scroll list from shared context tasks
  const infiniteTasks = useMemo(
    () => Array(LOOP_COUNT).fill(safeFocusTasks).flat(),
    [safeFocusTasks],
  );

  const defaultIndex = Math.floor(LOOP_COUNT * safeFocusTasks.length / 2);
  const initialTask = infiniteTasks[defaultIndex] ?? safeFocusTasks[0] ?? FALLBACK_TASK;

  const [currentIndex, setCurrentIndex] = useState(defaultIndex);
  const [activeTask, setActiveTask] = useState(initialTask);
  const [timer, setTimer] = useState(initialTask.focus * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [isBreak, setIsBreak] = useState(false);
  const [sessionResetKey, setSessionResetKey] = useState(0);
  const timerRef = useRef(initialTask.focus * 60);

  const isBreakRef = useRef(false);
  const activeTaskRef = useRef(activeTask);
  const focusPrefsRef = useRef(focusPreferences);
  const hasMountedTasksEffect = useRef(false); // guard: skip first run of focusTasks.length effect

  useEffect(() => { isBreakRef.current = isBreak; }, [isBreak]);
  useEffect(() => { activeTaskRef.current = activeTask; }, [activeTask]);
  useEffect(() => { focusPrefsRef.current = focusPreferences; }, [focusPreferences]);
  useEffect(() => { habitIdRef.current = habitId || null; }, [habitId]);
  useEffect(() => { timerRef.current = timer; }, [timer]);

  // React to habit navigation params — focus is a persistent tab so we must use an effect
  useEffect(() => {
    if (!routineName && !targetMinutes) return;

    let idx = defaultIndex;
    if (routineName) {
      const decodedName = decodeURIComponent(routineName);
      const baseIdx = safeFocusTasks.findIndex((t) => t.name === decodedName);
      if (baseIdx !== -1) {
        idx = Math.floor(LOOP_COUNT / 2) * safeFocusTasks.length + baseIdx;
      }
    }

    const task = infiniteTasks[idx] ?? safeFocusTasks[0] ?? FALLBACK_TASK;
    const parsedTargetMinutes = targetMinutes ? parseInt(targetMinutes, 10) : Number.NaN;
    const targetSeconds =
      Number.isFinite(parsedTargetMinutes) && parsedTargetMinutes > 0
        ? parsedTargetMinutes * 60
        : task.focus * 60;

    setCurrentIndex(idx);
    setActiveTask(task);
    activeTaskRef.current = task;
    setIsRunning(false);
    setIsBreak(false);
    isBreakRef.current = false;
    clearTimer();
    setTimer(targetSeconds);
    scrollY.value = idx * ITEM_HEIGHT;
    activeScrollIndex.value = idx;
    setTimeout(() => {
      flatListRef.current?.scrollToIndex({ index: idx, animated: false });
    }, 100);
  }, [routineName, targetMinutes]);

  // Unlock landscape only on Focus page──────────
  useEffect(() => {
    ScreenOrientation.unlockAsync();
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
    };
  }, []);

  // ── Reset task list when routines are added/removed in Options ───────────────
  useEffect(() => {
    // Skip on first mount — the routineName effect already positioned the list
    if (!hasMountedTasksEffect.current) {
      hasMountedTasksEffect.current = true;
      return;
    }
    const newInfinite = Array(LOOP_COUNT).fill(safeFocusTasks).flat();
    const newInitialIndex = Math.floor(newInfinite.length / 2);
    const newTask = newInfinite[newInitialIndex] ?? safeFocusTasks[0] ?? FALLBACK_TASK;
    setCurrentIndex(newInitialIndex);
    setActiveTask(newTask);
    activeTaskRef.current = newTask;
    setTimer(newTask.focus * 60);
    setIsRunning(false);
    setIsBreak(false);
    isBreakRef.current = false;
    clearTimer();
    scrollY.value = newInitialIndex * ITEM_HEIGHT;
    setTimeout(() => {
      flatListRef.current?.scrollToIndex({ index: newInitialIndex, animated: false });
    }, 50);
  }, [safeFocusTasks.length]);

  // Load beep sound player
  const beepPlayer = useAudioPlayer(require("../../assets/sounds/beep.wav"));
  const beepPlayerRef = useRef(beepPlayer);
  useEffect(() => { beepPlayerRef.current = beepPlayer; }, [beepPlayer]);

  const playBeep = () => {
    try {
      beepPlayerRef.current.seekTo(0);
      beepPlayerRef.current.play();
    } catch {}
  };
  const flatListRef = useRef(null);
  const scrollY = useSharedValue(defaultIndex * ITEM_HEIGHT);

  // ── Timer countdown ──────────────────────────────────────────────────────────
  useEffect(() => {
    let interval;
    if (isRunning) {
      interval = setInterval(() => {
        const current = timerRef.current;

        if (current <= 1) {
          const task = activeTaskRef.current;
          const prefs = focusPrefsRef.current;
          const inBreak = isBreakRef.current;

          if (!inBreak) {
            // Focus session finished → transition to break
            if (prefs.soundEnabled) playBeep();
            if (prefs.vibrationEnabled)
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            // ── Mark habit day done if launched from a habit ──
            if (habitIdRef.current) {
              runOnJS(markHabitDayDone)(habitIdRef.current);
            }
            clearTimer();
            isBreakRef.current = true;
            setIsBreak(true);
            setIsRunning(prefs.autoStartBreaks);
            const breakSeconds = task.break * 60;
            timerRef.current = breakSeconds;
            setTimer(breakSeconds);
          } else {
            // Break finished → reset to focus
            if (prefs.soundEnabled) playBeep();
            clearTimer();
            isBreakRef.current = false;
            setIsBreak(false);
            setIsRunning(false);
            const focusSeconds = task.focus * 60;
            timerRef.current = focusSeconds;
            setTimer(focusSeconds);
          }
          return;
        }

        const next = current - 1;
        timerRef.current = next;
        setTimer(next);
        if (!isBreakRef.current) updateTimerRemaining(next);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRunning, clearTimer, markHabitDayDone, updateTimerRemaining]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const onStartPress = () => {
    const next = !isRunning;
    setIsRunning(next);
    if (next && !isBreak) {
      startTimer(activeTask.name, timer);
    } else if (!next) {
      updateTimerRunning(false);
    }
  };

  const onResetPress = () => {
    setIsBreak(false);
    isBreakRef.current = false;
    setTimer(activeTask.focus * 60);
    setIsRunning(false);
    clearTimer();
    setSessionResetKey((k) => k + 1);
  };

  const changeTask = (index) => {
    const newTask = infiniteTasks[index];
    if (!newTask) return;

    setCurrentIndex(index);
    setActiveTask(newTask);
    activeTaskRef.current = newTask;
    setTimer(newTask.focus * 60);
    setIsRunning(false);
    setIsBreak(false);
    isBreakRef.current = false;
    clearTimer();
  };

  const adjustTimer = (amountInSeconds) => {
    if (isRunning || isBreak) return;
    const current = timerRef.current;
    const newTime = Math.max(60, current + amountInSeconds);
    if (newTime === current) return;

    if (activeTask.name !== "Custom") {
      const totalTasks = safeFocusTasks.length;
      const customIndexInBase = safeFocusTasks.findIndex((t) => t.name === "Custom");
      if (customIndexInBase !== -1) {
        const currentLoopStart =
          Math.floor(currentIndex / totalTasks) * totalTasks;
        const targetIndex = currentLoopStart + customIndexInBase;
        flatListRef.current?.scrollToIndex({ index: targetIndex, animated: true });
        setCurrentIndex(targetIndex);
        const customTask = infiniteTasks[targetIndex] ?? safeFocusTasks[customIndexInBase];
        if (customTask) {
          setActiveTask(customTask);
          activeTaskRef.current = customTask;
        }
      }
    }

    // Persist new focus minutes to the Custom task in context
    setFocusTasks((prev) => {
      const nextFocusMinutes = Math.max(1, Math.round(newTime / 60));

      if (!Array.isArray(prev) || prev.length === 0) {
        return [{ ...FALLBACK_TASK, id: "focus-custom", focus: nextFocusMinutes }];
      }

      let hasCustom = false;
      const updated = prev.map((t) => {
        if (t.name !== "Custom") return t;
        hasCustom = true;
        return { ...t, focus: nextFocusMinutes };
      });

      if (!hasCustom) {
        updated.push({
          ...FALLBACK_TASK,
          id: "focus-custom",
          focus: nextFocusMinutes,
        });
      }

      return updated;
    });

    timerRef.current = newTime;
    setTimer(newTime);
  };

  const activeScrollIndex = useSharedValue(defaultIndex);
  const triggerHapticTick = () => Haptics.selectionAsync();

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
      const currentCenteredIndex = Math.round(event.contentOffset.y / ITEM_HEIGHT);
      if (currentCenteredIndex !== activeScrollIndex.value) {
        activeScrollIndex.value = currentCenteredIndex;
        runOnJS(triggerHapticTick)();
      }
    },
  });

  const onMomentumScrollEnd = (event) => {
    const index = Math.round(event.nativeEvent.contentOffset.y / ITEM_HEIGHT);
    if (infiniteTasks[index] && index !== currentIndex) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      changeTask(index);
    }
  };

  const onTaskPress = (index) => {
    flatListRef.current?.scrollToIndex({ index, animated: true });
    if (index !== currentIndex) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      changeTask(index);
    }
  };

  // ── Progress dots ────────────────────────────────────────────────────────────
  const totalDots = 6;
  const totalTime = isBreak ? activeTask.break * 60 : activeTask.focus * 60;
  const percentageRemaining = totalTime > 0 ? timer / totalTime : 0;
  const filledDotsCount = Math.ceil(percentageRemaining * totalDots);
  const dotFilledColor = isBreak ? theme.colors.success : theme.colors.accent;

  // Shared value drives smooth dot animation
  const animatedFilledCount = useSharedValue(totalDots);

  // Only animate dots while the timer is actively running
  useEffect(() => {
    if (isRunning) {
      animatedFilledCount.value = withTiming(filledDotsCount, { duration: 600 });
    }
    // When not running (paused or +/- pressed): freeze — do nothing
  }, [filledDotsCount, isRunning]);

  // Snap to full (6) when a new session begins: task change, break toggle, or explicit reset
  useEffect(() => {
    animatedFilledCount.value = totalDots;
  }, [activeTask, isBreak, sessionResetKey]);

  // ── Shared sub-components ────────────────────────────────────────────────────
  const headerIcons = (
    <View style={styles.header}>
      <Pressable style={styles.iconButton} onPress={() => router.push("/(focus)/background")}>
        <SelectionBackgroundIcon color={iconColor} size={22} />
      </Pressable>
      <Pressable style={styles.iconButton} onPress={() => router.push("/(focus)/options")}>
        <Menu color={iconColor} size={22} />
      </Pressable>
    </View>
  );

  const progressDots = (
    <View style={styles.dotsContainer}>
      {Array.from({ length: totalDots }).map((_, i) => (
        <AnimatedDot
          key={i}
          index={i}
          filledColor={dotFilledColor}
          animatedFilledCount={animatedFilledCount}
        />
      ))}
    </View>
  );

  const taskPicker = isBreak ? (
    <View style={styles.breakLabelContainer}>
      <Text style={styles.breakLabel}>☕  Take a rest</Text>
      <Text style={[styles.breakSubLabel, { color: textMutedColor }]}>{activeTask.name}</Text>
    </View>
  ) : (
    <View style={styles.taskSelectorContainer}>
      <Animated.FlatList
        ref={flatListRef}
        data={infiniteTasks}
        keyExtractor={(item, index) => `${item.id}-${index}`}
        showsVerticalScrollIndicator={false}
        onScroll={scrollHandler}
        scrollEnabled={!isRunning}
        scrollEventThrottle={16}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        onMomentumScrollEnd={onMomentumScrollEnd}
        initialScrollIndex={defaultIndex}
        getItemLayout={(data, index) => ({
          length: ITEM_HEIGHT,
          offset: ITEM_HEIGHT * index,
          index,
        })}
        contentContainerStyle={{ paddingTop: HALF_LIST, paddingBottom: HALF_LIST }}
        renderItem={({ item, index }) => (
          <AnimatedTaskItem item={item} index={index} scrollY={scrollY} onPress={onTaskPress} textColor={textColor} />
        )}
      />
    </View>
  );

  // ── LANDSCAPE layout ─────────────────────────────────────────────────────────
  if (isLandscape) {
    const landscapeContent = (
      <ScreenWrapper style={{ backgroundColor: selectedBackground?.source ? "transparent" : undefined }}>
        {/* thin top bar */}
        <View style={styles.lsHeader}>
          <Pressable style={styles.iconButton} onPress={() => router.push("/(focus)/background")}>
            <SelectionBackgroundIcon color={iconColor} size={20} />
          </Pressable>
          <View style={styles.lsTitleRow}>
            <Text style={[styles.lsTitle, { color: textColor }, isBreak && styles.breakTitleText]}>
              {isBreak ? "Break" : "Focus"} Timer
            </Text>
            {progressDots}
          </View>
          <Pressable style={styles.iconButton} onPress={() => router.push("/(focus)/options")}>
            <Menu color={iconColor} size={20} />
          </Pressable>
        </View>

        {/* body: left = task picker · right = giant timer */}
        <View style={styles.lsBody}>
          {/* LEFT — task selector */}
          <View style={styles.lsLeft}>
            {taskPicker}
          </View>

          {/* DIVIDER */}
          <View style={styles.lsDivider} />

          {/* RIGHT — huge timer */}
          <View style={styles.lsRight}>
            <Text style={[styles.lsTimerDisplay, { color: textColor }, isBreak && styles.breakTimerText]}>
              {formatTime(timer)}
            </Text>
          </View>
        </View>

        {/* DOCK — floating pill at bottom */}
        <View style={styles.lsDock}>
          <Pressable
            style={[styles.dockIconBtn, (isRunning || isBreak) && styles.dockBtnDisabled]}
            onPress={isRunning || isBreak ? undefined : () => adjustTimer(-5 * 60)}
          >
            <MinusCircle color={iconColor} size={22} strokeWidth={1.5} />
          </Pressable>

          <Pressable style={styles.dockMainBtn} onPress={onStartPress}>
            {isRunning
              ? <Pause color={theme.colors.white} size={22} />
              : <Play color={theme.colors.white} size={22} />}
            <Text style={styles.dockMainText}>
              {isRunning ? "Pause" : isBreak ? "Start Break" : "Start"}
            </Text>
          </Pressable>

          <Pressable style={styles.dockGhostBtn} onPress={onResetPress}>
            <Text style={styles.dockGhostText}>{isBreak ? "Skip" : "Reset"}</Text>
          </Pressable>

          <Pressable
            style={[styles.dockIconBtn, (isRunning || isBreak) && styles.dockBtnDisabled]}
            onPress={isRunning || isBreak ? undefined : () => adjustTimer(5 * 60)}
          >
            <PlusCircle color={iconColor} size={22} strokeWidth={1.5} />
          </Pressable>
        </View>
      </ScreenWrapper>
    );

    if (selectedBackground?.source) {
      return (
        <ImageBackground source={selectedBackground.source} style={styles.backgroundImage} imageStyle={{ resizeMode: "cover" }}>
          <View style={styles.backgroundOverlay} />
          {landscapeContent}
        </ImageBackground>
      );
    }
    return landscapeContent;
  }

  // ── PORTRAIT layout ──────────────────────────────────────────────────────────
  const screenContent = (
    <ScreenWrapper style={{ backgroundColor: selectedBackground?.source ? "transparent" : undefined }}>
      <View style={styles.content}>
        {headerIcons}

        {/* Habit session indicator (shown when launched from a habit card) */}
        {habitId && habitTitle ? (
          <View style={styles.habitPill}>
            <View style={styles.habitPillDot} />
            <Text style={styles.habitPillText}>
              Habit · {decodeURIComponent(habitTitle)}
            </Text>
          </View>
        ) : null}

        {/* Title */}
        <View style={styles.titleContainer}>
          <Text style={[styles.titleText, { color: textColor }, isBreak && styles.breakTitleText]}>
            {isBreak ? "Break" : "Focus"}
          </Text>
          <Text style={[styles.titleText, { color: textColor }, isBreak && styles.breakTitleText]}>Timer</Text>
        </View>

        {progressDots}

        {/* Timer row */}
        <View style={styles.timerRow}>
          <AnimatedButton
            variant="iconOnly"
            icon={<MinusCircle color={iconColor} size={32} strokeWidth={1.5} />}
            onPress={isRunning || isBreak ? undefined : () => adjustTimer(-5 * 60)}
            style={{ opacity: isRunning || isBreak ? 0.3 : 1 }}
          />
          <Text style={[styles.timerDisplay, { color: textColor }]}>{formatTime(timer)}</Text>
          <AnimatedButton
            variant="iconOnly"
            icon={<PlusCircle color={iconColor} size={32} strokeWidth={1.5} />}
            onPress={isRunning || isBreak ? undefined : () => adjustTimer(5 * 60)}
            style={{ opacity: isRunning || isBreak ? 0.3 : 1 }}
          />
        </View>

        {taskPicker}

        {/* Action buttons */}
        <View style={styles.actionContainer}>
          <AnimatedButton
            title={isRunning ? "pause" : isBreak ? "start break" : "start"}
            icon={isRunning ? <Pause color={theme.colors.white} size={20} /> : <Play color={theme.colors.white} size={20} />}
            onPress={onStartPress}
          />
          <View style={styles.resetWrapper}>
            <AnimatedButton
              title={isBreak ? "skip break" : "reset"}
              onPress={onResetPress}
              variant="ghost"
              style={styles.resetButton}
              textStyle={[styles.resetText, { color: textSecondaryColor }]}
            />
            <View style={styles.dashRow}>
              {Array.from({ length: 8 }).map((_, i) => <View key={i} style={[styles.dash, { backgroundColor: textSecondaryColor }]} />)}
            </View>
          </View>
        </View>
      </View>
    </ScreenWrapper>
  );

  if (selectedBackground?.source) {
    return (
      <ImageBackground source={selectedBackground.source} style={styles.backgroundImage} imageStyle={{ resizeMode: "cover" }}>
        <View style={styles.backgroundOverlay} />
        {screenContent}
      </ImageBackground>
    );
  }
  return screenContent;
};

export default FocusTimerLayout;

const styles = StyleSheet.create({
  // ── Shared ───────────────────────────────────────────────────────────────────
  backgroundImage: { flex: 1 },
  backgroundOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
  },

  // ── Portrait ─────────────────────────────────────────────────────────────────
  content: { flex: 1, paddingHorizontal: 24, gap: 32, paddingBottom: 100 },
  habitPill: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(63,193,201,0.12)",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "rgba(63,193,201,0.28)",
    marginTop: -20,
  },
  habitPillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#3FC1C9" },
  habitPillText: { fontSize: 11, fontWeight: "700", color: "#3FC1C9", letterSpacing: 0.3 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  iconButton: { padding: 8 },
  titleContainer: { alignItems: "center" },
  titleText: {
    fontSize: 48,
    fontWeight: "800",
    color: theme.colors.dark.textPrimary,
    lineHeight: 52,
    letterSpacing: -1,
  },
  breakTitleText: { color: theme.colors.success },
  dotsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  timerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  timerDisplay: {
    fontSize: 72,
    fontWeight: "bold",
    color: theme.colors.dark.textPrimary,
    fontVariant: ["tabular-nums"],
    letterSpacing: -2,
  },
  taskSelectorContainer: { height: LIST_HEIGHT, justifyContent: "center" },
  breakLabelContainer: {
    height: LIST_HEIGHT,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  breakLabel: { color: theme.colors.success, fontSize: 22, fontWeight: "700", letterSpacing: 0.5 },
  breakSubLabel: { color: theme.colors.dark.textMuted, fontSize: 15, fontWeight: "500" },
  taskRow: {
    height: ITEM_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  taskText: { fontSize: 24, color: theme.colors.dark.textPrimary, fontWeight: "600" },
  actionContainer: { alignItems: "center", gap: 16 },
  resetText: { color: theme.colors.dark.textSecondary, fontSize: 16, fontWeight: "500" },
  resetWrapper: { alignItems: "center" },
  dashRow: { flexDirection: "row", gap: 4, marginTop: 6 },
  dash: { width: 4, height: 2, backgroundColor: theme.colors.dark.textSecondary },

  // ── Landscape ────────────────────────────────────────────────────────────────
  lsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 4,
  },
  lsTitleRow: {
    alignItems: "center",
    gap: 8,
  },
  lsTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: theme.colors.dark.textPrimary,
    letterSpacing: -0.5,
  },
  lsBody: {
    flex: 1,
    flexDirection: "row",
    alignItems: "stretch",
    paddingHorizontal: 12,
    paddingBottom: 4,
  },
  lsLeft: {
    flex: 4,
    justifyContent: "center",
    alignItems: "center",
  },
  lsDivider: {
    width: 1,
    backgroundColor: theme.colors.dark.surface,
    marginHorizontal: 16,
    alignSelf: "stretch",
  },
  lsRight: {
    flex: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  lsTimerDisplay: {
    fontSize: 120,
    fontWeight: "900",
    color: theme.colors.dark.textPrimary,
    fontVariant: ["tabular-nums"],
    letterSpacing: -6,
    includeFontPadding: false,
  },
  breakTimerText: { color: theme.colors.success },
  // Dock bar at the bottom in landscape
  lsDock: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginHorizontal: 24,
    marginBottom: 12,
    backgroundColor: theme.colors.dark.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  dockIconBtn: {
    padding: 10,
    borderRadius: 16,
    backgroundColor: theme.colors.dark.surfaceElevated,
  },
  dockBtnDisabled: { opacity: 0.25 },
  dockMainBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: theme.colors.accent,
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 18,
    marginHorizontal: 6,
  },
  dockMainText: {
    color: theme.colors.white,
    fontWeight: "800",
    fontSize: 15,
  },
  dockGhostBtn: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 18,
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
  },
  dockGhostText: {
    color: theme.colors.dark.textSecondary,
    fontWeight: "700",
    fontSize: 14,
  },
});
