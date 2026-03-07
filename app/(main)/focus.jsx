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
} from "react-native-reanimated";
import { useAudioPlayer } from "expo-audio";
import * as ScreenOrientation from "expo-screen-orientation";
import ScreenWrapper from "../../components/Common/ScreenWrapper";
import AnimatedButton from "../../components/Button/Button";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { SelectionBackgroundIcon } from "phosphor-react-native";
import { useAppContext } from "../../contexts/AppContext";

const ITEM_HEIGHT = 48;
const LIST_HEIGHT = 144;
const HALF_LIST = (LIST_HEIGHT - ITEM_HEIGHT) / 2;
const LOOP_COUNT = 200; // Multiplies the array 200 times for infinite scroll

const AnimatedTaskItem = ({ item, index, scrollY, onPress }) => {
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
      backgroundColor: "#FFFFFF",
      borderRadius: 2,
    };
  });

  return (
    <Pressable style={styles.taskRow} onPress={() => onPress(index)}>
      <Animated.View style={animatedLineStyle} />
      <Animated.Text style={[styles.taskText, animatedTextStyle]}>
        {item.name}
      </Animated.Text>
      <Animated.View style={animatedLineStyle} />
    </Pressable>
  );
};





const FocusTimerLayout = () => {
  const router = useRouter();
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
  } = useAppContext();

  // Build infinite scroll list from shared context tasks
  const infiniteTasks = useMemo(
    () => Array(LOOP_COUNT).fill(focusTasks).flat(),
    [focusTasks],
  );
  const initialScrollIndex = Math.floor(infiniteTasks.length / 2);

  const [currentIndex, setCurrentIndex] = useState(initialScrollIndex);
  const [activeTask, setActiveTask] = useState(infiniteTasks[initialScrollIndex]);
  const [timer, setTimer] = useState(activeTask.focus * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [isBreak, setIsBreak] = useState(false);

  const isBreakRef = useRef(false);
  const activeTaskRef = useRef(activeTask);
  const focusPrefsRef = useRef(focusPreferences);

  useEffect(() => { isBreakRef.current = isBreak; }, [isBreak]);
  useEffect(() => { activeTaskRef.current = activeTask; }, [activeTask]);
  useEffect(() => { focusPrefsRef.current = focusPreferences; }, [focusPreferences]);

  // ── Unlock landscape only on Focus page ───────────────────────────
  useEffect(() => {
    ScreenOrientation.unlockAsync();
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
    };
  }, []);

  // ── Reset task list when routines are added/removed in Options ───────────────
  useEffect(() => {
    const newInfinite = Array(LOOP_COUNT).fill(focusTasks).flat();
    const newInitialIndex = Math.floor(newInfinite.length / 2);
    const newTask = newInfinite[newInitialIndex];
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
  }, [focusTasks.length]);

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
  const scrollY = useSharedValue(initialScrollIndex * ITEM_HEIGHT);

  // ── Timer countdown ──────────────────────────────────────────────────────────
  useEffect(() => {
    let interval;
    if (isRunning) {
      interval = setInterval(() => {
        setTimer((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            const task = activeTaskRef.current;
            const prefs = focusPrefsRef.current;
            const inBreak = isBreakRef.current;

            if (!inBreak) {
              // Focus session finished → transition to break
              if (prefs.soundEnabled) playBeep();
              if (prefs.vibrationEnabled)
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              clearTimer();
              isBreakRef.current = true;
              setIsBreak(true);
              setIsRunning(prefs.autoStartBreaks);
              return task.break * 60;
            } else {
              // Break finished → reset to focus
              if (prefs.soundEnabled) playBeep();
              clearTimer();
              isBreakRef.current = false;
              setIsBreak(false);
              setIsRunning(false);
              return task.focus * 60;
            }
          }
          if (!isBreakRef.current) updateTimerRemaining(prev - 1);
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRunning]);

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
  };

  const changeTask = (index) => {
    const newTask = infiniteTasks[index];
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
    setTimer((prev) => {
      const newTime = Math.max(60, prev + amountInSeconds);

      if (activeTask.name !== "Custom") {
        const customIndexInBase = focusTasks.findIndex((t) => t.name === "Custom");
        if (customIndexInBase !== -1) {
          const currentLoopStart =
            Math.floor(currentIndex / focusTasks.length) * focusTasks.length;
          const targetIndex = currentLoopStart + customIndexInBase;
          flatListRef.current?.scrollToIndex({ index: targetIndex, animated: true });
          setCurrentIndex(targetIndex);
          const customTask = infiniteTasks[targetIndex];
          setActiveTask(customTask);
          activeTaskRef.current = customTask;
        }
      }

      // Persist new focus minutes to the Custom task in context
      setFocusTasks((prev) =>
        prev.map((t) =>
          t.name === "Custom" ? { ...t, focus: Math.max(1, Math.round(newTime / 60)) } : t,
        ),
      );

      return newTime;
    });
  };

  const activeScrollIndex = useSharedValue(initialScrollIndex);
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
  const dotFilledColor = isBreak ? "#4ade80" : "#FFFFFF";

  // ── Shared sub-components ────────────────────────────────────────────────────
  const headerIcons = (
    <View style={styles.header}>
      <Pressable style={styles.iconButton} onPress={() => router.push("/(focus)/background")}>
        <SelectionBackgroundIcon color="white" size={22} />
      </Pressable>
      <Pressable style={styles.iconButton} onPress={() => router.push("/(focus)/options")}>
        <Menu color="white" size={22} />
      </Pressable>
    </View>
  );

  const progressDots = (
    <View style={styles.dotsContainer}>
      {Array.from({ length: totalDots }).map((_, i) => (
        <View
          key={i}
          style={[styles.dot, { backgroundColor: i < filledDotsCount ? dotFilledColor : "#333" }]}
        />
      ))}
    </View>
  );

  const taskPicker = isBreak ? (
    <View style={styles.breakLabelContainer}>
      <Text style={styles.breakLabel}>☕  Take a rest</Text>
      <Text style={styles.breakSubLabel}>{activeTask.name}</Text>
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
        initialScrollIndex={initialScrollIndex}
        getItemLayout={(data, index) => ({
          length: ITEM_HEIGHT,
          offset: ITEM_HEIGHT * index,
          index,
        })}
        contentContainerStyle={{ paddingTop: HALF_LIST, paddingBottom: HALF_LIST }}
        renderItem={({ item, index }) => (
          <AnimatedTaskItem item={item} index={index} scrollY={scrollY} onPress={onTaskPress} />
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
            <SelectionBackgroundIcon color="white" size={20} />
          </Pressable>
          <View style={styles.lsTitleRow}>
            <Text style={[styles.lsTitle, isBreak && styles.breakTitleText]}>
              {isBreak ? "Break" : "Focus"} Timer
            </Text>
            {progressDots}
          </View>
          <Pressable style={styles.iconButton} onPress={() => router.push("/(focus)/options")}>
            <Menu color="white" size={20} />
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
            <Text style={[styles.lsTimerDisplay, isBreak && styles.breakTimerText]}>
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
            <MinusCircle color="white" size={22} strokeWidth={1.5} />
          </Pressable>

          <Pressable style={styles.dockMainBtn} onPress={onStartPress}>
            {isRunning
              ? <Pause color="black" size={22} />
              : <Play color="black" size={22} />}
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
            <PlusCircle color="white" size={22} strokeWidth={1.5} />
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

        {/* Title */}
        <View style={styles.titleContainer}>
          <Text style={[styles.titleText, isBreak && styles.breakTitleText]}>
            {isBreak ? "Break" : "Focus"}
          </Text>
          <Text style={[styles.titleText, isBreak && styles.breakTitleText]}>Timer</Text>
        </View>

        {progressDots}

        {/* Timer row */}
        <View style={styles.timerRow}>
          <AnimatedButton
            variant="iconOnly"
            icon={<MinusCircle color="white" size={32} strokeWidth={1.5} />}
            onPress={isRunning || isBreak ? undefined : () => adjustTimer(-5 * 60)}
            style={{ opacity: isRunning || isBreak ? 0.3 : 1 }}
          />
          <Text style={styles.timerDisplay}>{formatTime(timer)}</Text>
          <AnimatedButton
            variant="iconOnly"
            icon={<PlusCircle color="white" size={32} strokeWidth={1.5} />}
            onPress={isRunning || isBreak ? undefined : () => adjustTimer(5 * 60)}
            style={{ opacity: isRunning || isBreak ? 0.3 : 1 }}
          />
        </View>

        {taskPicker}

        {/* Action buttons */}
        <View style={styles.actionContainer}>
          <AnimatedButton
            title={isRunning ? "pause" : isBreak ? "start break" : "start"}
            icon={isRunning ? <Pause color="black" size={20} /> : <Play color="black" size={20} />}
            onPress={onStartPress}
          />
          <View style={styles.resetWrapper}>
            <AnimatedButton
              title={isBreak ? "skip break" : "reset"}
              onPress={onResetPress}
              variant="ghost"
              style={styles.resetButton}
              textStyle={styles.resetText}
            />
            <View style={styles.dashRow}>
              {Array.from({ length: 8 }).map((_, i) => <View key={i} style={styles.dash} />)}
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
    color: "white",
    lineHeight: 52,
    letterSpacing: -1,
  },
  breakTitleText: { color: "#4ade80" },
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
    color: "white",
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
  breakLabel: { color: "#4ade80", fontSize: 22, fontWeight: "700", letterSpacing: 0.5 },
  breakSubLabel: { color: "rgba(255,255,255,0.5)", fontSize: 15, fontWeight: "500" },
  taskRow: {
    height: ITEM_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  taskText: { fontSize: 24, color: "#FFFFFF", fontWeight: "600" },
  actionContainer: { alignItems: "center", gap: 16 },
  resetText: { color: "#888", fontSize: 16, fontWeight: "500" },
  resetWrapper: { alignItems: "center" },
  dashRow: { flexDirection: "row", gap: 4, marginTop: 6 },
  dash: { width: 4, height: 2, backgroundColor: "#888" },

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
    color: "white",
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
    backgroundColor: "rgba(255,255,255,0.08)",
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
    color: "white",
    fontVariant: ["tabular-nums"],
    letterSpacing: -6,
    includeFontPadding: false,
  },
  breakTimerText: { color: "#4ade80" },
  // Dock bar at the bottom in landscape
  lsDock: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginHorizontal: 24,
    marginBottom: 12,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  dockIconBtn: {
    padding: 10,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  dockBtnDisabled: { opacity: 0.25 },
  dockMainBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "white",
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 18,
    marginHorizontal: 6,
  },
  dockMainText: {
    color: "black",
    fontWeight: "800",
    fontSize: 15,
  },
  dockGhostBtn: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  dockGhostText: {
    color: "rgba(255,255,255,0.6)",
    fontWeight: "700",
    fontSize: 14,
  },
});
