import { useEffect, useState, useRef, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ImageBackground,
  useWindowDimensions,
  StatusBar,
} from "react-native";
import {
  Menu,
  Minus,
  Pause,
  Play,
  Plus,
  XSquare,
  Timer,
} from "lucide-react-native";
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  interpolate,
  Extrapolation,
  runOnJS,
  withTiming,
  FadeInDown,
} from "react-native-reanimated";
import { useAudioPlayer } from "expo-audio";
import * as ScreenOrientation from "expo-screen-orientation";
import * as Haptics from "expo-haptics";
import { useRouter, useLocalSearchParams } from "expo-router";
import { SelectionBackgroundIcon } from "phosphor-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import ScreenWrapper from "../../components/Common/ScreenWrapper";
import { useAppContext } from "../../contexts/AppContext";
import { GuidePopup } from "../../components/Common/GuidePopup";

// ── Layout Constants ────────────────────────────────────────────────────────
const ITEM_HEIGHT = 80;
const VISIBLE_ITEMS = 3;
const LIST_HEIGHT = ITEM_HEIGHT * VISIBLE_ITEMS;
const HALF_LIST = ITEM_HEIGHT;
const LOOP_COUNT = 200;
const FALLBACK_TASK = {
  id: "focus-fallback-custom",
  name: "Custom",
  focus: 25,
  break: 5,
};

const normaliseTask = (task) => {
  const focus = Number(task?.focus);
  const breakMinutes = Number(task?.break);

  return {
    id: String(task?.id ?? FALLBACK_TASK.id),
    name:
      typeof task?.name === "string" && task.name.trim().length > 0
        ? task.name
        : FALLBACK_TASK.name,
    focus: Number.isFinite(focus)
      ? Math.max(1, Math.round(focus))
      : FALLBACK_TASK.focus,
    break: Number.isFinite(breakMinutes)
      ? Math.max(1, Math.round(breakMinutes))
      : FALLBACK_TASK.break,
  };
};

// ── Tactile Button (Brutalist 3D Press) ─────────────────────────────────────
const TactileButton = ({
  onPress,
  onPressIn,
  onPressOut,
  disabled,
  wrapperStyle,
  innerStyle,
  children,
  shadowColor,
}) => {
  return (
    <View
      style={[
        styles_base.tactileWrapper,
        wrapperStyle,
        { backgroundColor: shadowColor },
      ]}
    >
      <Pressable
        disabled={disabled}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={({ pressed }) => [
          styles_base.tactileInner,
          innerStyle,
          pressed && !disabled && styles_base.tactilePressed,
          disabled && styles_base.tactileDisabled,
        ]}
      >
        {children}
      </Pressable>
    </View>
  );
};

// ── Segmented Progress Bar (LCD Style) ──────────────────────────────────────
const AnimatedSegment = ({
  index,
  total,
  filledColor,
  animatedFilledCount,
}) => {
  const animStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      animatedFilledCount.value,
      [index, index + 1],
      [0, 1],
      Extrapolation.CLAMP,
    );
    return {
      backgroundColor: filledColor,
      opacity: opacity > 0.05 ? opacity : 0,
    };
  });

  return (
    <View
      style={[
        styles_base.segmentBlock,
        index === total - 1 && { borderRightWidth: 0 },
      ]}
    >
      <Animated.View style={[styles_base.segmentFill, animStyle]} />
    </View>
  );
};

// ── Animated Task Item ──────────────────────────────────────────────────────
const AnimatedTaskItem = ({
  item,
  index,
  scrollY,
  onPress,
  textColor,
  activeColor,
}) => {
  const inputRange = [
    (index - 1) * ITEM_HEIGHT,
    index * ITEM_HEIGHT,
    (index + 1) * ITEM_HEIGHT,
  ];

  const animatedTextStyle = useAnimatedStyle(() => {
    const isCenter =
      Math.abs(scrollY.value - index * ITEM_HEIGHT) < ITEM_HEIGHT / 2;

    return {
      color: isCenter ? activeColor : textColor,
    };
  });

  const animatedRowStyle = useAnimatedStyle(() => {
    const scale = interpolate(
      scrollY.value,
      inputRange,
      [0.7, 1.1, 0.7],
      Extrapolation.CLAMP,
    );
    const opacity = interpolate(
      scrollY.value,
      inputRange,
      [0.3, 1, 0.3],
      Extrapolation.CLAMP,
    );
    const rotateX = interpolate(
      scrollY.value,
      inputRange,
      [45, 0, -45],
      Extrapolation.CLAMP,
    );
    const translateY = interpolate(
      scrollY.value,
      inputRange,
      [-8, 0, 8],
      Extrapolation.CLAMP,
    );

    return {
      transform: [
        { perspective: 400 },
        { scale },
        { rotateX: `${rotateX}deg` },
        { translateY },
      ],
      opacity,
    };
  });

  return (
    <Pressable style={styles_base.taskRow} onPress={() => onPress(index)}>
      <Animated.View style={[styles_base.taskRowContent, animatedRowStyle]}>
        <View
          style={[styles_base.scrollerLine, { backgroundColor: textColor }]}
        />
        <Animated.Text
          style={[styles_base.taskText, animatedTextStyle]}
          numberOfLines={1}
        >
          {item.name.toUpperCase()}
        </Animated.Text>
        <View
          style={[styles_base.scrollerLine, { backgroundColor: textColor }]}
        />
      </Animated.View>
    </Pressable>
  );
};

const FocusTimerLayout = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { habitId, targetMinutes, habitTitle, routineName } =
    useLocalSearchParams();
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
    addFocusTime,
    activeTimer,
    theme,
  } = useAppContext();

  const styles = useMemo(() => createStyles(theme), [theme]);

  useEffect(() => {
    return () => stopAdjusting();
  }, []);

  const hasBackground = !!selectedBackground?.source;
  const baseBg = theme.colors.background;
  const textColor = theme.colors.textPrimary;
  const textMutedColor = theme.colors.textSecondary;
  const iconColor = theme.colors.textPrimary;

  const safeFocusTasks = useMemo(() => {
    if (!Array.isArray(focusTasks) || focusTasks.length === 0)
      return [{ ...FALLBACK_TASK }];
    return focusTasks.map((task) => normaliseTask(task));
  }, [focusTasks]);

  const infiniteTasks = useMemo(
    () => Array(LOOP_COUNT).fill(safeFocusTasks).flat(),
    [safeFocusTasks],
  );

  const defaultIndex = Math.floor((LOOP_COUNT * safeFocusTasks.length) / 2);
  const initialTask =
    infiniteTasks[defaultIndex] ?? safeFocusTasks[0] ?? FALLBACK_TASK;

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

  useEffect(() => {
    isBreakRef.current = isBreak;
  }, [isBreak]);
  useEffect(() => {
    activeTaskRef.current = activeTask;
  }, [activeTask]);
  useEffect(() => {
    focusPrefsRef.current = focusPreferences;
  }, [focusPreferences]);
  useEffect(() => {
    habitIdRef.current = habitId || null;
  }, [habitId]);
  useEffect(() => {
    timerRef.current = timer;
  }, [timer]);

  // Handle Params & Routines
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
    const parsedTargetMinutes = targetMinutes
      ? parseInt(targetMinutes, 10)
      : Number.NaN;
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
      ScreenOrientation.lockAsync(
        ScreenOrientation.OrientationLock.PORTRAIT_UP,
      );
    };
  }, []);

  const beepPlayer = useAudioPlayer(require("../../assets/sounds/beep.wav"));
  const beepPlayerRef = useRef(beepPlayer);
  useEffect(() => {
    beepPlayerRef.current = beepPlayer;
  }, [beepPlayer]);

  const playBeep = () => {
    try {
      beepPlayerRef.current.seekTo(0);
      beepPlayerRef.current.play();
    } catch {}
  };

  const flatListRef = useRef(null);
  const scrollY = useSharedValue(defaultIndex * ITEM_HEIGHT);

  // Timer Core Loop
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
            if (prefs.vibrationEnabled)
              Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Success,
              );
            if (habitIdRef.current)
              runOnJS(markHabitDayDone)(habitIdRef.current);
            runOnJS(addFocusTime)(task.focus * 60);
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
        if (!isBreakRef.current) {
          updateTimerRemaining(next);
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRunning, clearTimer, markHabitDayDone, updateTimerRemaining, addFocusTime]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Actions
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
    const nextFocusMinutes = Math.max(1, Math.round(newTime / 60));

    if (activeTask.name !== "Custom") {
      const totalTasks = safeFocusTasks.length;
      const customIndexInBase = safeFocusTasks.findIndex(
        (t) => t.name === "Custom",
      );
      if (customIndexInBase !== -1) {
        const currentLoopStart =
          Math.floor(currentIndex / totalTasks) * totalTasks;
        const targetIndex = currentLoopStart + customIndexInBase;
        flatListRef.current?.scrollToIndex({
          index: targetIndex,
          animated: true,
        });
        setCurrentIndex(targetIndex);

        const updatedCustomTask = {
          ...FALLBACK_TASK,
          id: "focus-custom",
          focus: nextFocusMinutes,
        };
        setActiveTask(updatedCustomTask);
        activeTaskRef.current = updatedCustomTask;
      }
    } else {
      const updatedCustomTask = { ...activeTask, focus: nextFocusMinutes };
      setActiveTask(updatedCustomTask);
      activeTaskRef.current = updatedCustomTask;
    }

    timerRef.current = newTime;
    setTimer(newTime);
  };

  const adjustTimerIntervalRef = useRef(null);
  const adjustStepCountRef = useRef(0);

  const startAdjusting = (direction) => {
    if (isRunning || isBreak) return;
    stopAdjusting();
    adjustStepCountRef.current = 0;

    const runAdjustment = () => {
      let minutes = 1;
      if (adjustStepCountRef.current > 15) {
        minutes = 5;
      } else if (adjustStepCountRef.current > 5) {
        minutes = 2;
      }

      adjustTimer(direction * minutes * 60);
      adjustStepCountRef.current++;

      const nextDelay =
        adjustStepCountRef.current > 15
          ? 100
          : adjustStepCountRef.current > 5
            ? 150
            : 300;
      adjustTimerIntervalRef.current = setTimeout(runAdjustment, nextDelay);
    };

    runAdjustment();
  };

  const stopAdjusting = () => {
    if (adjustTimerIntervalRef.current) {
      clearTimeout(adjustTimerIntervalRef.current);
      adjustTimerIntervalRef.current = null;
    }
  };

  // Scrolling logic
  const activeScrollIndex = useSharedValue(defaultIndex);
  const triggerHapticTick = () => Haptics.selectionAsync();

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
      const currentCenteredIndex = Math.round(
        event.contentOffset.y / ITEM_HEIGHT,
      );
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

  // Progress UI values
  const totalDots = 12; // 12 segments for the LCD bar
  const totalTime = isBreak ? activeTask.break * 60 : activeTask.focus * 60;
  const percentageRemaining = totalTime > 0 ? timer / totalTime : 0;
  const floatFilledCount = percentageRemaining * totalDots;
  const dotFilledColor = isBreak ? theme.colors.success : theme.colors.accent;

  const animatedFilledCount = useSharedValue(totalDots);

  useEffect(() => {
    if (isRunning) {
      animatedFilledCount.value = withTiming(floatFilledCount, {
        duration: 1000,
      });
    } else {
      animatedFilledCount.value = floatFilledCount;
    }
  }, [floatFilledCount, isRunning]);

  useEffect(() => {
    const newTotalTime = isBreak
      ? activeTask.break * 60
      : activeTask.focus * 60;
    const newPercentage = newTotalTime > 0 ? timer / newTotalTime : 0;
    animatedFilledCount.value = newPercentage * totalDots;
  }, [activeTask, isBreak, sessionResetKey]);

  const activeTimerPill =
    activeTimer && !isRunning ? (
      <Animated.View
        entering={FadeInDown.duration(300)}
        style={styles.activeTimerBar}
      >
        <View style={styles.activeTimerLeft}>
          <Timer size={18} color={theme.colors.textPrimary} strokeWidth={3} />
          <Text style={styles.activeTimerText}>BACKGROUND FOCUS</Text>
        </View>
        <Text style={styles.activeTimerClock}>
          {`${Math.floor(activeTimer.remainingSeconds / 60)}:${String(activeTimer.remainingSeconds % 60).padStart(2, "0")}`}
        </Text>
      </Animated.View>
    ) : null;

  // UI Components
  const headerIcons = (
    <View style={[styles.header, { paddingTop: Math.max(insets.top, 10) }]}>
      <Pressable
        style={styles.brutalistIconButton}
        onPress={() => router.push("/(focus)/background")}
      >
        <SelectionBackgroundIcon color={iconColor} size={20} weight="bold" />
      </Pressable>
      <Pressable
        style={styles.brutalistIconButton}
        onPress={() => router.push("/settings")}
      >
        <Menu color={iconColor} size={20} strokeWidth={3} />
      </Pressable>
    </View>
  );

  const progressBlocks = (
    <View
      style={[styles.lcdBarContainer, isLandscape && styles.lsLcdBarContainer]}
    >
      {Array.from({ length: totalDots }).map((_, i) => (
        <AnimatedSegment
          key={i}
          index={i}
          total={totalDots}
          filledColor={dotFilledColor}
          animatedFilledCount={animatedFilledCount}
        />
      ))}
    </View>
  );

  const taskPicker = isBreak ? (
    <View style={styles.breakLabelContainer}>
      <Text style={styles.breakLabel}>SYSTEM PAUSED</Text>
      <Text style={[styles.breakSubLabel, { color: textMutedColor }]}>
        {activeTask.name.toUpperCase()}
      </Text>
    </View>
  ) : (
    <View style={styles.taskSelectorContainer}>
      <View style={styles.selectorHighlightBox} pointerEvents="none">
        <View style={styles.selectorLineLeft} />
        <View style={styles.selectorLineRight} />
      </View>
      <Animated.FlatList
        ref={flatListRef}
        data={infiniteTasks}
        keyExtractor={(item, index) => `${item.id}-${index}`}
        showsVerticalScrollIndicator={false}
        bounces={false}
        onScroll={scrollHandler}
        scrollEnabled={!isRunning}
        scrollEventThrottle={16}
        snapToInterval={ITEM_HEIGHT}
        snapToAlignment="start"
        decelerationRate="fast"
        onMomentumScrollEnd={onMomentumScrollEnd}
        initialScrollIndex={defaultIndex}
        getItemLayout={(data, index) => ({
          length: ITEM_HEIGHT,
          offset: ITEM_HEIGHT * index,
          index,
        })}
        contentContainerStyle={{
          paddingTop: HALF_LIST,
          paddingBottom: HALF_LIST,
        }}
        renderItem={({ item, index }) => (
          <AnimatedTaskItem
            item={item}
            index={index}
            scrollY={scrollY}
            onPress={onTaskPress}
            textColor={textColor}
            activeColor={theme.colors.textPrimary}
          />
        )}
      />
    </View>
  );

  const screenContent = (
    <View
      style={[
        styles.mainWrapper,
        { backgroundColor: hasBackground ? "transparent" : baseBg },
      ]}
    >
      <StatusBar barStyle="dark-content" />
      <GuidePopup 
        guideKey="focus_intro"
        title="Deep Focus"
        description="Eliminate distractions. Pick a routine and start the timer to commit to your task. Earn points for every successful session!"
        bottom={150}
      />
      {headerIcons}

      {activeTimerPill}

      <View style={styles.content}>
        <View style={styles.topSection}>
          {habitId && habitTitle ? (
            <View style={styles.habitBadge}>
              <Text style={styles.habitBadgeText}>
                LINKED: {decodeURIComponent(habitTitle).toUpperCase()}
              </Text>
            </View>
          ) : null}

          <View style={styles.titleContainer}>
            <Text style={[styles.titleText, isBreak && styles.breakTitleText]}>
              {isBreak ? "BREAK" : "FOCUS"}
            </Text>
            <Text style={[styles.titleText, isBreak && styles.breakTitleText]}>
              MODE
            </Text>
          </View>
        </View>

        <View style={styles.timerMainContainer}>
          <View style={styles.timerRow}>
            <TactileButton
              onPressIn={() => startAdjusting(-1)}
              onPressOut={stopAdjusting}
              disabled={isRunning || isBreak}
              wrapperStyle={styles.adjustBtnWrapper}
              innerStyle={styles.adjustBtnInner}
              shadowColor={theme.colors.textPrimary}
            >
              <Minus color={iconColor} size={28} strokeWidth={4} />
            </TactileButton>

            <Text
              style={styles.timerDisplay}
              adjustsFontSizeToFit
              numberOfLines={1}
            >
              {formatTime(timer)}
            </Text>

            <TactileButton
              onPressIn={() => startAdjusting(1)}
              onPressOut={stopAdjusting}
              disabled={isRunning || isBreak}
              wrapperStyle={styles.adjustBtnWrapper}
              innerStyle={styles.adjustBtnInner}
              shadowColor={theme.colors.textPrimary}
            >
              <Plus color={iconColor} size={28} strokeWidth={4} />
            </TactileButton>
          </View>

          {progressBlocks}
          {taskPicker}
        </View>

        {/* Action Buttons Area (Fixed Height to prevent layout shift) */}
        <View style={styles.actionAreaContainer}>
          <TactileButton
            onPress={onStartPress}
            wrapperStyle={styles.mainBtnWrapper}
            innerStyle={[
              styles.mainBtnInner,
              isBreak && { backgroundColor: theme.colors.success },
            ]}
            shadowColor={theme.colors.textPrimary}
          >
            {isRunning ? (
              <Pause color={theme.colors.surface} size={28} strokeWidth={3} />
            ) : (
              <Play color={theme.colors.surface} size={28} strokeWidth={3} />
            )}
            <Text style={styles.mainActionText}>
              {isRunning ? "PAUSE" : isBreak ? "REST" : "START"}
            </Text>
          </TactileButton>

          <View style={styles.abortBtnPlaceholder}>
            {(isRunning || isBreak || timer < activeTask.focus * 60) && (
              <TactileButton
                onPress={onResetPress}
                wrapperStyle={styles.abortBtnWrapper}
                innerStyle={styles.abortBtnInner}
                shadowColor={theme.colors.textPrimary}
              >
                <XSquare
                  color={theme.colors.textPrimary}
                  size={18}
                  strokeWidth={3}
                />
                <Text style={styles.abortBtnText}>
                  {isBreak ? "SKIP BREAK" : "ABORT SESSION"}
                </Text>
              </TactileButton>
            )}
          </View>
        </View>

        {/* Explicit safe area spacer for bottom nav bar clearance */}
        <View style={{ height: Math.max(insets.bottom, 20) + 80 }} />
      </View>
    </View>
  );

  const landscapeContent = (
    <View
      style={[
        styles.mainWrapper,
        { backgroundColor: hasBackground ? "transparent" : baseBg },
      ]}
    >
      <StatusBar hidden={true} />
      <View
        style={[
          styles.lsContainer,
          {
            paddingBottom: Math.max(insets.bottom + 12, 12),
            paddingLeft: Math.max(insets.left + 12, 12),
            paddingRight: Math.max(insets.right + 12, 12),
          },
        ]}
      >
        <View style={styles.lsHeader}>
          <Pressable
            style={styles.brutalistIconButtonSmall}
            onPress={() => router.push("/(focus)/background")}
          >
            <SelectionBackgroundIcon
              color={iconColor}
              size={18}
              weight="bold"
            />
          </Pressable>
          <View style={styles.lsTitleRow}>
            <Text style={[styles.lsTitle, isBreak && styles.breakTitleText]}>
              {isBreak ? "BREAK" : "FOCUS"} MODE
            </Text>
            {progressBlocks}
          </View>
          <Pressable
            style={styles.brutalistIconButtonSmall}
            onPress={() => router.push("/settings")}
          >
            <Menu color={iconColor} size={18} strokeWidth={3} />
          </Pressable>
        </View>

        <View style={styles.lsBody}>
          <View style={styles.lsLeft}>{taskPicker}</View>
          <View style={styles.lsDivider} />
          <View style={styles.lsRight}>
            <Text
              style={[styles.lsTimerDisplay, isBreak && styles.breakTimerText]}
            >
              {formatTime(timer)}
            </Text>
          </View>
        </View>

        <View style={styles.lsDock}>
          <TactileButton
            onPressIn={() => startAdjusting(-1)}
            onPressOut={stopAdjusting}
            disabled={isRunning || isBreak}
            wrapperStyle={styles.lsDockIconBtnWrap}
            innerStyle={styles.lsDockIconBtn}
            shadowColor={theme.colors.textPrimary}
          >
            <Minus color={iconColor} size={20} strokeWidth={4} />
          </TactileButton>

          <TactileButton
            onPress={onStartPress}
            wrapperStyle={styles.lsDockMainBtnWrap}
            innerStyle={styles.lsDockMainBtn}
            shadowColor={theme.colors.textPrimary}
          >
            {isRunning ? (
              <Pause color={theme.colors.surface} size={20} strokeWidth={3} />
            ) : (
              <Play color={theme.colors.surface} size={20} strokeWidth={3} />
            )}
            <Text style={styles.dockMainText}>
              {isRunning ? "PAUSE" : isBreak ? "REST" : "START"}
            </Text>
          </TactileButton>

          {(isRunning || isBreak || timer < activeTask.focus * 60) && (
            <TactileButton
              onPress={onResetPress}
              wrapperStyle={styles.lsDockGhostBtnWrap}
              innerStyle={styles.lsDockGhostBtn}
              shadowColor={theme.colors.textPrimary}
            >
              <Text style={styles.dockGhostText}>
                {isBreak ? "SKIP" : "ABORT"}
              </Text>
            </TactileButton>
          )}

          <TactileButton
            onPressIn={() => startAdjusting(1)}
            onPressOut={stopAdjusting}
            disabled={isRunning || isBreak}
            wrapperStyle={styles.lsDockIconBtnWrap}
            innerStyle={styles.lsDockIconBtn}
            shadowColor={theme.colors.textPrimary}
          >
            <Plus color={iconColor} size={20} strokeWidth={4} />
          </TactileButton>
        </View>
      </View>
    </View>
  );

  const activeContent = isLandscape ? landscapeContent : screenContent;

  if (hasBackground) {
    return (
      <ImageBackground
        source={selectedBackground.source}
        style={styles.backgroundImage}
        imageStyle={{ resizeMode: "cover" }}
      >
        <View style={styles.backgroundOverlay} />
        {activeContent}
      </ImageBackground>
    );
  }
  return activeContent;
};

export default FocusTimerLayout;

const styles_base = StyleSheet.create({
  tactileWrapper: {},
  tactileInner: {
    width: "100%",
    height: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    transform: [{ translateY: -4 }],
  },
  tactilePressed: {
    transform: [{ translateY: -1 }],
  },
  tactileDisabled: {
    opacity: 0.5,
  },
  segmentBlock: {
    flex: 1,
    borderRightWidth: 2,
    borderColor: "black", // Fallback, will be overridden
    padding: 1,
  },
  segmentFill: {
    flex: 1,
    borderRadius: 2,
  },
  taskRow: {
    height: ITEM_HEIGHT,
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
  },
  taskRowContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    paddingHorizontal: 20,
  },
  scrollerLine: {
    flex: 1,
    height: 2,
    borderRadius: 1,
    opacity: 0.3,
  },
  taskText: {
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: 0.5,
    textAlign: "center",
    marginHorizontal: 15,
  },
});

const createStyles = (theme) =>
  StyleSheet.create({
    mainWrapper: { flex: 1 },
    backgroundImage: { flex: 1 },
    backgroundOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(255, 255, 255, 0.4)",
    },

    content: {
      flex: 1,
      paddingHorizontal: 20,
      justifyContent: "space-between",
    },
    // Header
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      width: "100%",
      paddingHorizontal: 20,
      marginBottom: 8,
    },
    brutalistIconButton: {
      width: 36,
      height: 36,
      backgroundColor: theme.colors.surface,
      borderWidth: 2,
      borderColor: theme.colors.textPrimary,
      borderBottomWidth: 4,
      borderRadius: theme.borderRadius.md,
      alignItems: "center",
      justifyContent: "center",
    },

    activeTimerBar: {
      backgroundColor: theme.colors.accent,
      borderWidth: 2,
      borderColor: theme.colors.textPrimary,
      borderBottomWidth: 4,
      borderRadius: 14,
      padding: 12,
      marginHorizontal: 20,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 10,
    },
    activeTimerLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    activeTimerText: {
      fontSize: 10,
      fontWeight: "900",
      color: theme.colors.textPrimary,
      letterSpacing: 0.5,
    },
    activeTimerClock: {
      fontSize: 14,
      fontWeight: "900",
      color: theme.colors.textPrimary,
      fontVariant: ["tabular-nums"],
    },

    topSection: {
      alignItems: "center",
      gap: 6,
    },

    // Badges & Titles
    habitBadge: {
      backgroundColor: theme.colors.primary,
      borderWidth: 2,
      borderColor: theme.colors.textPrimary,
      borderBottomWidth: 3,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 6,
      transform: [{ rotate: "-2deg" }],
    },
    habitBadgeText: {
      fontSize: 9,
      fontWeight: "900",
      color: theme.colors.textPrimary,
      letterSpacing: 1,
    },
    titleContainer: { alignItems: "center" },
    titleText: {
      fontSize: 28,
      fontWeight: "900",
      color: theme.colors.textPrimary,
      lineHeight: 30,
      letterSpacing: -1,
      textTransform: "uppercase",
    },
    breakTitleText: { color: theme.colors.success },

    // Timer Section
    timerMainContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 16,
      paddingVertical: 0,
    },
    timerRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      width: "100%",
    },
    timerDisplay: {
      flex: 1,
      textAlign: "center",
      fontSize: 64,
      fontWeight: "900",
      color: theme.colors.textPrimary,
      fontVariant: ["tabular-nums"],
      letterSpacing: -2,
    },

    // Tactile Adjust Buttons
    adjustBtnWrapper: {
      width: 44,
      height: 44,
      borderRadius: 12,
    },
    adjustBtnInner: {
      backgroundColor: theme.colors.surfaceMuted,
      borderWidth: 2,
      borderColor: theme.colors.textPrimary,
      borderRadius: 12,
    },

    // Segmented Progress Bar (LCD)
    lcdBarContainer: {
      flexDirection: "row",
      width: "80%",
      height: 20,
      backgroundColor: theme.colors.surfaceMuted,
      borderWidth: 2,
      borderColor: theme.colors.textPrimary,
      borderRadius: 6,
      overflow: "hidden",
    },
    lsLcdBarContainer: { width: 140, height: 20 },

    // Selector Wheel
    taskSelectorContainer: {
      height: LIST_HEIGHT,
      width: "80%",
      justifyContent: "center",
      alignItems: "center",
      position: "relative",
    },
    selectorHighlightBox: {
      position: "absolute",
      top: HALF_LIST,
      width: "100%",
      height: ITEM_HEIGHT,
      backgroundColor: theme.colors.surface,
      borderWidth: 2,
      borderColor: theme.colors.textPrimary,
      borderLeftWidth: 8,
      borderRightWidth: 8,
      borderRadius: 14,
      zIndex: -1,
      shadowColor: theme.colors.textPrimary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 1,
      shadowRadius: 0,
      elevation: 4,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 6,
    },
    selectorLineLeft: {
      width: 14,
      height: 4,
      backgroundColor: theme.colors.textPrimary,
      borderRadius: 2,
    },
    selectorLineRight: {
      width: 14,
      height: 4,
      backgroundColor: theme.colors.textPrimary,
      borderRadius: 2,
    },

    // Break state labels
    breakLabelContainer: {
      height: LIST_HEIGHT,
      width: 220,
      justifyContent: "center",
      alignItems: "center",
      gap: 6,
    },
    breakLabel: {
      color: theme.colors.success,
      fontSize: 18,
      fontWeight: "900",
      letterSpacing: 0.5,
    },

    // --- Button & Action Area ---
    actionAreaContainer: {
      alignItems: "center",
      // Fixed height to absolutely prevent layout shifting when Abort appears
      height: 110,
      justifyContent: "flex-start",
    },
    mainBtnWrapper: {
      width: "100%",
      height: 56,
      borderRadius: 14,
    },
    mainBtnInner: {
      backgroundColor: theme.colors.accent,
      borderWidth: 2,
      borderColor: theme.colors.textPrimary,
      borderRadius: 14,
      gap: 8,
    },
    mainActionText: {
      color: theme.colors.surface,
      fontSize: 18,
      fontWeight: "Heavy",
      letterSpacing: 1,
    },
    abortBtnPlaceholder: {
      height: 40,
      width: "100%",
      marginTop: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    abortBtnWrapper: {
      width: "60%",
      height: 40,
      borderRadius: 10,
    },
    abortBtnInner: {
      backgroundColor: theme.colors.surface,
      borderWidth: 2,
      borderColor: theme.colors.textPrimary,
      borderRadius: 10,
      gap: 6,
    },
    abortBtnText: {
      color: theme.colors.textPrimary,
      fontSize: 12,
      fontWeight: "900",
      letterSpacing: 0.5,
    },

    // --- Landscape Styles ---
    lsContainer: { flex: 1, gap: 12 },
    lsHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    brutalistIconButtonSmall: {
      width: 32,
      height: 32,
      backgroundColor: theme.colors.surface,
      borderWidth: 2,
      borderColor: theme.colors.textPrimary,
      borderBottomWidth: 3,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    lsTitleRow: { alignItems: "center", gap: 4 },
    lsTitle: {
      fontSize: 16,
      fontWeight: "900",
      color: theme.colors.textPrimary,
      letterSpacing: 0.5,
    },
    lsBody: { flex: 1, flexDirection: "row", alignItems: "stretch", gap: 16 },
    lsLeft: { flex: 1, justifyContent: "center", alignItems: "center" },
    lsDivider: {
      width: 3,
      backgroundColor: theme.colors.textPrimary,
      borderRadius: 2,
    },
    lsRight: { flex: 1.5, justifyContent: "center", alignItems: "center" },
    lsTimerDisplay: {
      fontSize: 72,
      fontWeight: "900",
      color: theme.colors.textPrimary,
      fontVariant: ["tabular-nums"],
      letterSpacing: -2,
      includeFontPadding: false,
    },
    lsDock: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      backgroundColor: theme.colors.surface,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: theme.colors.textPrimary,
      borderBottomWidth: 3,
      paddingVertical: 8,
      paddingHorizontal: 16,
      alignSelf: "center",
    },
    lsDockIconBtnWrap: { width: 36, height: 36, borderRadius: 8 },
    lsDockIconBtn: {
      backgroundColor: theme.colors.surfaceMuted,
      borderWidth: 2,
      borderColor: theme.colors.textPrimary,
      borderRadius: 8,
      transform: [{ translateY: -3 }],
    },
    lsDockMainBtnWrap: { width: 120, height: 36, borderRadius: 8 },
    lsDockMainBtn: {
      backgroundColor: theme.colors.accent,
      borderWidth: 2,
      borderColor: theme.colors.textPrimary,
      borderRadius: 8,
      gap: 6,
      transform: [{ translateY: -3 }],
    },
    dockMainText: {
      color: theme.colors.surface,
      fontWeight: "900",
      fontSize: 14,
      letterSpacing: 1,
    },
    lsDockGhostBtnWrap: { width: 80, height: 36, borderRadius: 8 },
    lsDockGhostBtn: {
      backgroundColor: theme.colors.surface,
      borderWidth: 2,
      borderColor: theme.colors.textPrimary,
      borderRadius: 8,
      transform: [{ translateY: -3 }],
    },
    dockGhostText: {
      color: theme.colors.textPrimary,
      fontWeight: "900",
      fontSize: 12,
      letterSpacing: 0.5,
    },
  });
