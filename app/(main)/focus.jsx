import { useEffect, useState, useRef, useMemo } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import {
  ArrowLeft,
  Menu,
  MinusCircle,
  Pause,
  Play,
  PlusCircle,
} from "lucide-react-native";
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  interpolate,
  Extrapolation,
  runOnJS, // <-- Fixed import here
} from "react-native-reanimated";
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
  const { startTimer, updateTimerRemaining, updateTimerRunning, clearTimer } = useAppContext();

  const [tasks, setTasks] = useState([
    { id: "1", name: "Study", time: 25 * 60 },
    { id: "2", name: "Read", time: 20 * 60 },
    { id: "3", name: "Work", time: 50 * 60 },
    { id: "4", name: "Exercise", time: 15 * 60 },
    { id: "5", name: "Meditate", time: 10 * 60 },
    { id: "6", name: "Custom", time: 30 * 60 },
  ]);

  



  const infiniteTasks = useMemo(
    () => Array(LOOP_COUNT).fill(tasks).flat(),
    [tasks],
  );
  const initialScrollIndex = Math.floor(infiniteTasks.length / 2);

  const [currentIndex, setCurrentIndex] = useState(initialScrollIndex);
  const [activeTask, setActiveTask] = useState(
    infiniteTasks[initialScrollIndex],
  );
  const [timer, setTimer] = useState(activeTask.time);
  const [isRunning, setIsRunning] = useState(false);

  const flatListRef = useRef(null);
  const scrollY = useSharedValue(initialScrollIndex * ITEM_HEIGHT);

  useEffect(() => {
    let interval;
    if (isRunning) {
      interval = setInterval(() => {
        setTimer((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            setIsRunning(false);
            clearTimer();
            return 0;
          }
          updateTimerRemaining(prev - 1);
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
    if (next) {
      startTimer(activeTask.name, timer);
    } else {
      updateTimerRunning(false);
    }
  };

  const onResetPress = () => {
    setTimer(activeTask.time);
    setIsRunning(false);
    clearTimer();
  };

  const changeTask = (index) => {
    const newTask = infiniteTasks[index];
    setCurrentIndex(index);
    setActiveTask(newTask);
    setTimer(newTask.time);
    setIsRunning(false);
  };

  const adjustTimer = (amountInSeconds) => {
    if (isRunning) return;

    setTimer((prev) => {
      const newTime = Math.max(0, prev + amountInSeconds);

      if (activeTask.name !== "Custom") {
        const customIndexInBase = tasks.findIndex((t) => t.name === "Custom");
        const currentLoopStart =
          Math.floor(currentIndex / tasks.length) * tasks.length;
        const targetIndex = currentLoopStart + customIndexInBase;

        flatListRef.current?.scrollToIndex({
          index: targetIndex,
          animated: true,
        });

        setCurrentIndex(targetIndex);
        setActiveTask(infiniteTasks[targetIndex]);
      }

      return newTime;
    });
  };

  const activeScrollIndex = useSharedValue(initialScrollIndex);

  const triggerHapticTick = () => {
    Haptics.selectionAsync();
  };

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

  const totalDots = 6;
  const percentageRemaining = activeTask.time > 0 ? timer / activeTask.time : 0;
  const filledDotsCount = Math.ceil(percentageRemaining * totalDots);

  return (
    <ScreenWrapper>
      <View style={styles.content}>
        <View style={styles.header}>
          <Pressable
            style={styles.iconButton}
            onPress={() => router.push("/(focus)/background")}
          >
            <SelectionBackgroundIcon color="white" size={24} />
          </Pressable>

          <Pressable
            style={styles.iconButton}
            onPress={() => router.push("/(focus)/options")}
          >
            <Menu color="white" size={24} />
          </Pressable>
        </View>

        <View style={styles.titleContainer}>
          <Text style={styles.titleText}>Focus</Text>
          <Text style={styles.titleText}>Timer</Text>
        </View>

        <View style={styles.dotsContainer}>
          {Array.from({ length: totalDots }).map((_, index) => {
            const isFilled = index < filledDotsCount;
            return (
              <View
                key={index}
                style={[
                  styles.dot,
                  isFilled ? styles.dotFilled : styles.dotEmpty,
                ]}
              />
            );
          })}
        </View>

        <View style={styles.timerRow}>
          <AnimatedButton
            variant="iconOnly"
            icon={<MinusCircle color="white" size={32} strokeWidth={1.5} />}
            onPress={isRunning ? undefined : () => adjustTimer(-5 * 60)}
            style={{ opacity: isRunning ? 0.3 : 1 }}
          />

          <Text style={styles.timerDisplay}>{formatTime(timer)}</Text>

          <AnimatedButton
            variant="iconOnly"
            icon={<PlusCircle color="white" size={32} strokeWidth={1.5} />}
            onPress={isRunning ? undefined : () => adjustTimer(5 * 60)}
            style={{ opacity: isRunning ? 0.3 : 1 }}
          />
        </View>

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
              />
            )}
          />
        </View>

        <View style={styles.actionContainer}>
          <AnimatedButton
            title={isRunning ? "pause" : "start"}
            icon={
              isRunning ? (
                <Pause color="black" size={20} />
              ) : (
                <Play color="black" size={20} />
              )
            }
            onPress={onStartPress}
          />

          <View style={styles.resetWrapper}>
            <AnimatedButton
              title="reset"
              onPress={onResetPress}
              variant="ghost"
              style={styles.resetButton}
              textStyle={styles.resetText}
            />
            <View style={styles.dashRow}>
              {Array.from({ length: 8 }).map((_, i) => (
                <View key={i} style={styles.dash} />
              ))}
            </View>
          </View>
        </View>
      </View>
    </ScreenWrapper>
  );
};

export default FocusTimerLayout;

const styles = StyleSheet.create({
  content: { flex: 1, paddingHorizontal: 24, gap: 32 },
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
  dotsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  dot: { width: 14, height: 14, borderRadius: 7 },
  dotFilled: { backgroundColor: "#FFFFFF" },
  dotEmpty: { backgroundColor: "#444444" },
  timerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  timerAdjustButton: { padding: 8 },
  timerDisplay: {
    fontSize: 72,
    fontWeight: "bold",
    color: "white",
    fontVariant: ["tabular-nums"],
    letterSpacing: -2,
  },
  taskSelectorContainer: { height: LIST_HEIGHT, justifyContent: "center" },
  taskRow: {
    height: ITEM_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  taskText: { fontSize: 24, color: "#FFFFFF", fontWeight: "600" },
  actionContainer: { alignItems: "center", gap: 16 },
  startButton: {
    backgroundColor: "#FFFFFF",
    width: "100%",
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: "center",
  },
  startButtonText: {
    color: "#000000",
    fontSize: 20,
    fontWeight: "bold",
    textTransform: "uppercase",
  },
  resetText: {
    color: "#888",
    fontSize: 16,
    fontWeight: "500",
  },
  resetWrapper: {
    alignItems: "center",
  },
  dashRow: {
    flexDirection: "row",
    gap: 4,
    marginTop: 6,
  },
  dash: {
    width: 4,
    height: 2,
    backgroundColor: "#888",
  },
});
