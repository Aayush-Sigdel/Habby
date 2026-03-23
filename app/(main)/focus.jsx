import { useEffect, useState, useRef, useMemo } from "react";
import { View, Text, StyleSheet, Pressable, ImageBackground, useWindowDimensions, StatusBar } from "react-native";
import { Menu, Minus, Pause, Play, Plus, XSquare } from "lucide-react-native";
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
import * as Haptics from "expo-haptics";
import { useRouter, useLocalSearchParams } from "expo-router";
import { SelectionBackgroundIcon } from "phosphor-react-native";
import { useAppContext } from "../../contexts/AppContext";
import theme from "../../constants/theme";

const ITEM_HEIGHT = 64;

// ── Animated progress block (Brutalist dots) ─────────────────────────────────
const AnimatedBlock = ({ index, filledColor, animatedFilledCount }) => {
  const animStyle = useAnimatedStyle(() => {
    const fillLevel = interpolate(
      animatedFilledCount.value,
      [index, index + 1],
      [0, 1],
      Extrapolation.CLAMP,
    );
    return {
      backgroundColor: fillLevel > 0.5 ? filledColor : theme.colors.surfaceMuted,
      transform: [{ scaleY: interpolate(fillLevel, [0, 1], [0.6, 1]) }],
      borderWidth: 3,
      borderColor: theme.colors.textPrimary,
    };
  });
  return <Animated.View style={[styles.blockDot, animStyle]} />;
};

const LIST_HEIGHT = 192;
const HALF_LIST = (LIST_HEIGHT - ITEM_HEIGHT) / 2;
const LOOP_COUNT = 200; 
const FALLBACK_TASK = { id: "focus-fallback-custom", name: "Custom", focus: 25, break: 5 };

const normaliseTask = (task) => {
  const focus = Number(task?.focus);
  const breakMinutes = Number(task?.break);

  return {
    id: String(task?.id ?? FALLBACK_TASK.id),
    name: typeof task?.name === "string" && task.name.trim().length > 0 ? task.name : FALLBACK_TASK.name,
    focus: Number.isFinite(focus) ? Math.max(1, Math.round(focus)) : FALLBACK_TASK.focus,
    break: Number.isFinite(breakMinutes) ? Math.max(1, Math.round(breakMinutes)) : FALLBACK_TASK.break,
  };
};

const AnimatedTaskItem = ({ item, index, scrollY, onPress, textColor }) => {
  const inputRange = [
    (index - 1) * ITEM_HEIGHT,
    index * ITEM_HEIGHT,
    (index + 1) * ITEM_HEIGHT,
  ];

  const animatedTextStyle = useAnimatedStyle(() => {
    const scale = interpolate(scrollY.value, inputRange, [0.8, 1.2, 0.8], Extrapolation.CLAMP);
    const opacity = interpolate(scrollY.value, inputRange, [0.4, 1, 0.4], Extrapolation.CLAMP);
    const isCenter = Math.abs(scrollY.value - index * ITEM_HEIGHT) < ITEM_HEIGHT / 2;

    return {
      transform: [{ scale }],
      opacity,
      color: isCenter ? theme.colors.accent : textColor, // Use accent color for active item instead of solid background
    };
  });

  return (
    <Pressable style={styles.taskRow} onPress={() => onPress(index)}>
      <Animated.Text style={[styles.taskText, animatedTextStyle]} numberOfLines={1}>
        {item.name.toUpperCase()}
      </Animated.Text>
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

  // For Brutalist style, we might ignore background if we want pure flat, but we'll support it if set.
  const hasBackground = !!selectedBackground?.source;
  const baseBg = theme.colors.background;
  const textColor = theme.colors.textPrimary;
  const textMutedColor = theme.colors.textSecondary;
  const iconColor = theme.colors.textPrimary;

  const safeFocusTasks = useMemo(() => {
    if (!Array.isArray(focusTasks) || focusTasks.length === 0) {
      return [{ ...FALLBACK_TASK }];
    }
    return focusTasks.map((task) => normaliseTask(task));
  }, [focusTasks]);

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
  const hasMountedTasksEffect = useRef(false);

  useEffect(() => { isBreakRef.current = isBreak; }, [isBreak]);
  useEffect(() => { activeTaskRef.current = activeTask; }, [activeTask]);
  useEffect(() => { focusPrefsRef.current = focusPreferences; }, [focusPreferences]);
  useEffect(() => { habitIdRef.current = habitId || null; }, [habitId]);
  useEffect(() => { timerRef.current = timer; }, [timer]);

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

  useEffect(() => {
    ScreenOrientation.unlockAsync();
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
    };
  }, []);

  useEffect(() => {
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
            if (prefs.soundEnabled) playBeep();
            if (prefs.vibrationEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  };

  const onResetPress = () => {
    setIsBreak(false);
    isBreakRef.current = false;
    setTimer(activeTask.focus * 60);
    setIsRunning(false);
    clearTimer();
    setSessionResetKey((k) => k + 1);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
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

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (activeTask.name !== "Custom") {
      const totalTasks = safeFocusTasks.length;
      const customIndexInBase = safeFocusTasks.findIndex((t) => t.name === "Custom");
      if (customIndexInBase !== -1) {
        const currentLoopStart = Math.floor(currentIndex / totalTasks) * totalTasks;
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
        updated.push({ ...FALLBACK_TASK, id: "focus-custom", focus: nextFocusMinutes });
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

  const totalDots = 6;
  const totalTime = isBreak ? activeTask.break * 60 : activeTask.focus * 60;
  const percentageRemaining = totalTime > 0 ? timer / totalTime : 0;
  const filledDotsCount = Math.ceil(percentageRemaining * totalDots);
  const dotFilledColor = isBreak ? theme.colors.success : theme.colors.accent;

  const animatedFilledCount = useSharedValue(totalDots);

  useEffect(() => {
    if (isRunning) {
      animatedFilledCount.value = withTiming(filledDotsCount, { duration: 600 });
    }
  }, [filledDotsCount, isRunning]);

  useEffect(() => {
    animatedFilledCount.value = totalDots;
  }, [activeTask, isBreak, sessionResetKey]);

  const headerIcons = (
    <View style={styles.header}>
      <Pressable style={styles.brutalistIconButton} onPress={() => router.push("/(focus)/background")}>
        <SelectionBackgroundIcon color={iconColor} size={24} weight="bold" />
      </Pressable>
      <Pressable style={styles.brutalistIconButton} onPress={() => router.push("/settings")}>
        <Menu color={iconColor} size={24} strokeWidth={3} />
      </Pressable>
    </View>
  );

  const progressBlocks = (
    <View style={styles.blocksContainer}>
      {Array.from({ length: totalDots }).map((_, i) => (
        <AnimatedBlock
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
      <Text style={styles.breakLabel}>SYSTEM PAUSED</Text>
      <Text style={[styles.breakSubLabel, { color: textMutedColor }]}>{activeTask.name.toUpperCase()}</Text>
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
      {/* Targeting brackets for selector */}
      <View style={styles.selectorBrackets} pointerEvents="none">
        <View style={[styles.bracketLine, styles.bracketTopLeft]} />
        <View style={[styles.bracketLine, styles.bracketBottomLeft]} />
      </View>
    </View>
  );

  const screenContent = (
    <ScreenWrapper style={{ backgroundColor: baseBg }}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.content}>
        {headerIcons}

        {habitId && habitTitle ? (
          <View style={styles.habitBadge}>
            <Text style={styles.habitBadgeText}>HABIT LINKED: {decodeURIComponent(habitTitle).toUpperCase()}</Text>
          </View>
        ) : null}

        <View style={styles.titleContainer}>
          <Text style={[styles.titleText, isBreak && styles.breakTitleText]}>
            {isBreak ? "BREAK" : "FOCUS"}
          </Text>
          <Text style={[styles.titleText, isBreak && styles.breakTitleText]}>MODE</Text>
        </View>

        {progressBlocks}

        <View style={styles.timerRow}>
          <Pressable 
            style={[styles.adjustBtn, (isRunning || isBreak) && styles.adjustBtnDisabled]} 
            onPress={isRunning || isBreak ? undefined : () => adjustTimer(-5 * 60)}
          >
            <Minus color={iconColor} size={32} strokeWidth={4} />
          </Pressable>
          <Text style={styles.timerDisplay}>{formatTime(timer)}</Text>
          <Pressable 
            style={[styles.adjustBtn, (isRunning || isBreak) && styles.adjustBtnDisabled]} 
            onPress={isRunning || isBreak ? undefined : () => adjustTimer(5 * 60)}
          >
            <Plus color={iconColor} size={32} strokeWidth={4} />
          </Pressable>
        </View>

        {taskPicker}

        <View style={styles.actionContainer}>
          <Pressable 
            style={[styles.mainActionBtn, isBreak ? { backgroundColor: theme.colors.success } : {}]} 
            onPress={onStartPress}
          >
            {isRunning ? (
              <Pause color={theme.colors.surface} size={28} strokeWidth={3} />
            ) : (
              <Play color={theme.colors.surface} size={28} strokeWidth={3} />
            )}
            <Text style={styles.mainActionText}>
              {isRunning ? "PAUSE" : isBreak ? "REST" : "START"}
            </Text>
          </Pressable>

          {(isRunning || isBreak || timer < activeTask.focus * 60) && (
            <Pressable style={styles.resetBtn} onPress={onResetPress}>
              <XSquare color={theme.colors.textPrimary} size={18} strokeWidth={3} />
              <Text style={styles.resetBtnText}>{isBreak ? "SKIP BREAK" : "ABORT"}</Text>
            </Pressable>
          )}
        </View>
      </View>
    </ScreenWrapper>
  );

  if (isLandscape) {
    // Landscape logic mapping to Brutalist styles
    return (
      <ScreenWrapper style={{ backgroundColor: baseBg }}>
        <StatusBar hidden={true} />
        <View style={styles.lsContainer}>
          <View style={styles.lsHeader}>
            <Pressable style={styles.brutalistIconButtonSmall} onPress={() => router.push("/(focus)/background")}>
              <SelectionBackgroundIcon color={iconColor} size={20} weight="bold" />
            </Pressable>
            <View style={styles.lsTitleRow}>
              <Text style={[styles.lsTitle, isBreak && styles.breakTitleText]}>
                {isBreak ? "BREAK" : "FOCUS"} MODE
              </Text>
              {progressBlocks}
            </View>
            <Pressable style={styles.brutalistIconButtonSmall} onPress={() => router.push("/settings")}>
              <Menu color={iconColor} size={20} strokeWidth={3} />
            </Pressable>
          </View>

          <View style={styles.lsBody}>
            <View style={styles.lsLeft}>
              {taskPicker}
            </View>
            <View style={styles.lsDivider} />
            <View style={styles.lsRight}>
              <Text style={[styles.lsTimerDisplay, isBreak && styles.breakTimerText]}>
                {formatTime(timer)}
              </Text>
            </View>
          </View>

          <View style={styles.lsDock}>
            <Pressable
              style={[styles.dockIconBtn, (isRunning || isBreak) && styles.dockBtnDisabled]}
              onPress={isRunning || isBreak ? undefined : () => adjustTimer(-5 * 60)}
            >
              <Minus color={iconColor} size={24} strokeWidth={4} />
            </Pressable>

            <Pressable style={styles.dockMainBtn} onPress={onStartPress}>
              {isRunning
                ? <Pause color={theme.colors.surface} size={24} strokeWidth={3} />
                : <Play color={theme.colors.surface} size={24} strokeWidth={3} />}
              <Text style={styles.dockMainText}>
                {isRunning ? "PAUSE" : isBreak ? "REST" : "START"}
              </Text>
            </Pressable>

            {(isRunning || isBreak || timer < activeTask.focus * 60) && (
              <Pressable style={styles.dockGhostBtn} onPress={onResetPress}>
                <Text style={styles.dockGhostText}>{isBreak ? "SKIP" : "ABORT"}</Text>
              </Pressable>
            )}

            <Pressable
              style={[styles.dockIconBtn, (isRunning || isBreak) && styles.dockBtnDisabled]}
              onPress={isRunning || isBreak ? undefined : () => adjustTimer(5 * 60)}
            >
              <Plus color={iconColor} size={24} strokeWidth={4} />
            </Pressable>
          </View>
        </View>
      </ScreenWrapper>
    );
  }

  // Portrait with bg check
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
  backgroundImage: { flex: 1 },
  backgroundOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.85)",
  },

  content: { flex: 1, paddingHorizontal: 20, gap: 16, paddingBottom: 40, paddingTop: 12 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brutalistIconButton: {
    width: 44,
    height: 44,
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  
  habitBadge: {
    alignSelf: "center",
    backgroundColor: theme.colors.primary,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    transform: [{ rotate: "-1deg" }],
  },
  habitBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },

  titleContainer: { alignItems: "center", marginTop: 4 },
  titleText: {
    fontSize: 42,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    lineHeight: 42,
    letterSpacing: -1,
    textTransform: "uppercase",
  },
  breakTitleText: { color: theme.colors.success },

  blocksContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    height: 20,
  },
  blockDot: { 
    width: 18, 
    height: 18, 
    borderRadius: 4,
  },

  timerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 0,
    marginTop: 4,
  },
  adjustBtn: {
    width: 52,
    height: 52,
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  adjustBtnDisabled: { opacity: 0.3 },
  timerDisplay: {
    fontSize: 64,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    fontVariant: ["tabular-nums"],
    letterSpacing: -2,
  },

  taskSelectorContainer: { 
    height: LIST_HEIGHT, 
    justifyContent: "center",
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    borderRadius: 12,
    overflow: "hidden",
  },
  breakLabelContainer: {
    height: LIST_HEIGHT,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.success,
    borderBottomWidth: 4,
    borderRadius: 12,
    borderStyle: "dashed",
    gap: 8,
  },
  breakLabel: { color: theme.colors.success, fontSize: 22, fontWeight: "900", letterSpacing: 0.5 },
  breakSubLabel: { color: theme.colors.textPrimary, fontSize: 14, fontWeight: "800", letterSpacing: 0.5 },
  
  taskRow: {
    height: ITEM_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  taskText: { 
    fontSize: 20, 
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  selectorBrackets: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bracketLine: {
    position: 'absolute',
    backgroundColor: theme.colors.textPrimary,
    opacity: 0.1,
  },
  bracketTopLeft: { top: '35%', left: 24, right: 24, height: 2, borderRadius: 1 },
  bracketBottomLeft: { bottom: '35%', left: 24, right: 24, height: 2, borderRadius: 1 },

  actionContainer: { 
    alignItems: "stretch", 
    gap: 12, 
    marginTop: 12 
  },
  mainActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.accent,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
    borderRadius: 16,
    paddingVertical: 16,
    gap: 8,
  },
  mainActionText: {
    color: theme.colors.surface,
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 1,
  },
  resetBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    borderRadius: 12,
    paddingVertical: 12,
    gap: 6,
    marginHorizontal: 40,
  },
  resetBtnText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.5,
  },

  // ── Landscape ────────────────────────────────────────────────────────────────
  lsContainer: { flex: 1, padding: 12, gap: 12 },
  lsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brutalistIconButtonSmall: {
    width: 36,
    height: 36,
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 3,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  lsTitleRow: {
    alignItems: "center",
    gap: 6,
  },
  lsTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  lsBody: {
    flex: 1,
    flexDirection: "row",
    alignItems: "stretch",
    gap: 20,
  },
  lsLeft: {
    flex: 1,
    justifyContent: "center",
  },
  lsDivider: {
    width: 2,
    backgroundColor: theme.colors.textPrimary,
    borderRadius: 1,
  },
  lsRight: {
    flex: 1.5,
    justifyContent: "center",
    alignItems: "center",
  },
  lsTimerDisplay: {
    fontSize: 96,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    fontVariant: ["tabular-nums"],
    letterSpacing: -4,
    includeFontPadding: false,
  },
  // Dock bar at the bottom in landscape
  lsDock: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    paddingVertical: 10,
    paddingHorizontal: 20,
    alignSelf: "center",
  },
  dockIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  dockMainBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.accent,
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    gap: 8,
  },
  dockMainText: {
    color: theme.colors.surface,
    fontWeight: "900",
    fontSize: 16,
    letterSpacing: 0.5,
  },
  dockGhostBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 3,
  },
  dockGhostText: {
    color: theme.colors.textPrimary,
    fontWeight: "800",
    fontSize: 14,
    letterSpacing: 0.5,
  },
});
