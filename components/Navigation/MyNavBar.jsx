import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withSequence,
  withTiming,
  Easing,
  useDerivedValue,
  Extrapolation,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BookOpen, House, Timer, ListChecks } from "lucide-react-native";
import * as Haptics from "expo-haptics";

// Export so screens can use for bottom padding
export const NAVBAR_HEIGHT = 64;
export const NAVBAR_BOTTOM_OFFSET = 20; // min gap from screen edge
export const NAVBAR_TOTAL_SPACE = NAVBAR_HEIGHT + NAVBAR_BOTTOM_OFFSET + 20; // approx safe padding

const theme = {
  colors: {
    primary: "#16161F",
    white: "#FFFFFF",
    black: "#000000",
    inactive: "rgba(255,255,255,0.6)",
  },
  borderRadius: { large: 26 },
};

const PILL_INSET = 5;
const SPRING_CONFIG = { damping: 16, stiffness: 160, mass: 0.8 };
const BOUNCE_SPRING = { damping: 8, stiffness: 280, mass: 0.6 };

const getIcon = (routeName) => {
  switch (routeName) {
    case "focus":
      return Timer;
    case "habbit":
      return ListChecks;
    case "journal":
      return BookOpen;
    default:
      return House;
  }
};

// ==========================================
// TAB BUTTON COMPONENT
// ==========================================
const TabButton = ({
  routeName,
  label,
  isFocused,
  onPress,
  indicatorPosition,
  tabWidth,
  index,
  routes_length,
  pillExtra,
}) => {
  const bounce = useSharedValue(1);
  const wiggle = useSharedValue(0);

  // Dynamically calculate progress based on the pill's real-time position
  const progress = useDerivedValue(() => {
    if (tabWidth === 0) return isFocused ? 1 : 0;

    // Calculate where the pill would be if centered on this tab (clamped to bar)
    const pw = tabWidth + pillExtra;
    const tabCenter = index * tabWidth + tabWidth / 2;
    const barW = tabWidth * routes_length;
    const thisTargetX = Math.max(PILL_INSET, Math.min(tabCenter - pw / 2, barW - pw - PILL_INSET));

    // Calculate distance between the indicator and this tab's target
    const distanceX = Math.abs(indicatorPosition.value - thisTargetX);

    // Convert distance into a 0 to 1 progress (1 = perfectly centered, 0 = far away)
    return interpolate(distanceX, [0, tabWidth], [1, 0], Extrapolation.CLAMP);
  });

  // Shift content horizontally to stay centered with the pill on edge tabs
  const contentShift = useDerivedValue(() => {
    if (tabWidth === 0) return 0;
    const pw = tabWidth + pillExtra;
    const tabCenter = index * tabWidth + tabWidth / 2;
    const barW = tabWidth * routes_length;
    const pillLeft = Math.max(PILL_INSET, Math.min(tabCenter - pw / 2, barW - pw - PILL_INSET));
    const pillCenter = pillLeft + pw / 2;
    const offset = pillCenter - tabCenter;
    return offset * progress.value;
  });

  useEffect(() => {
    if (isFocused) {
      bounce.value = withSequence(
        withTiming(0.75, { duration: 60, easing: Easing.out(Easing.quad) }),
        withSpring(1, BOUNCE_SPRING),
      );
      wiggle.value = withSequence(
        withTiming(-12, { duration: 70, easing: Easing.out(Easing.quad) }),
        withTiming(10, { duration: 70, easing: Easing.inOut(Easing.quad) }),
        withTiming(-6, { duration: 60, easing: Easing.inOut(Easing.quad) }),
        withSpring(0, { damping: 12, stiffness: 200 }),
      );
    }
  }, [isFocused]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [0, -2]) },
      { scale: bounce.value * interpolate(progress.value, [0, 1], [1, 1.12]) },
      { rotate: `${wiggle.value}deg` },
    ],
  }));

  // Crossfade icon layers based on pill proximity, not isFocused state
  const activeIconStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const inactiveIconStyle = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
  }));

  const labelWrapStyle = useAnimatedStyle(() => ({
    maxWidth: interpolate(progress.value, [0, 1], [0, 100]),
    opacity: interpolate(progress.value, [0, 0.5, 1], [0, 0, 1]),
    marginLeft: interpolate(progress.value, [0, 1], [0, 6]),
  }));

  const IconComponent = getIcon(routeName);

  const contentStyle = useAnimatedStyle(() => ({
    flexDirection: 'row',
    alignItems: 'center',
    transform: [{ translateX: contentShift.value }],
  }));

  return (
    <Pressable
      style={styles.tabItem}
      onPress={onPress}
      android_ripple={null}
      unstable_pressDelay={0}
    >
      <Animated.View style={contentStyle}>
      <Animated.View style={iconStyle}>
        <View style={styles.iconContainer}>
          <Animated.View style={[styles.iconLayer, activeIconStyle]}>
            <IconComponent
              size={21}
              color={theme.colors.black}
              strokeWidth={2.4}
            />
          </Animated.View>
          <Animated.View style={[styles.iconLayer, inactiveIconStyle]}>
            <IconComponent
              size={21}
              color={theme.colors.inactive}
              strokeWidth={1.8}
            />
          </Animated.View>
        </View>
      </Animated.View>

      <Animated.View style={[styles.labelWrap, labelWrapStyle]}>
        <Animated.Text numberOfLines={1} style={styles.label}>
          {label}
        </Animated.Text>
      </Animated.View>
      </Animated.View>
    </Pressable>
  );
};

// ==========================================
// MAIN NAVBAR COMPONENT
// ==========================================
const MyNavBar = ({ state, descriptors, navigation }) => {
  const [barWidth, setBarWidth] = useState(0);
  const indicatorPosition = useSharedValue(0);
  const isDragging = useSharedValue(0);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const routes = state.routes;
  const tabWidth = barWidth > 0 ? barWidth / routes.length : 0;
  const PILL_EXTRA = 16;
  const pillWidth = tabWidth + PILL_EXTRA;

  const triggerHaptic = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }, []);

  const navigateToIndex = useCallback(
    (index) => {
      const route = routes[index];
      if (route && state.index !== index) {
        triggerHaptic();
        navigation.navigate(route.name);
      }
    },
    [routes, state.index, navigation, triggerHaptic],
  );

  useEffect(() => {
    if (tabWidth > 0) {
      const pw = tabWidth + PILL_EXTRA;
      const tabCenter = state.index * tabWidth + tabWidth / 2;
      const targetX = Math.max(PILL_INSET, Math.min(tabCenter - pw / 2, barWidth - pw - PILL_INSET));
      indicatorPosition.value = withSpring(targetX, SPRING_CONFIG);
    }
  }, [state.index, tabWidth, barWidth]);

  const panGesture = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-8, 8])
    .onStart(() => {
      isDragging.value = withTiming(1, { duration: 150 });
    })
    .onUpdate((e) => {
      if (!tabWidth) return;
      const maxDrag = barWidth - pillWidth - PILL_INSET;
      const targetX = e.x - pillWidth / 2;
      indicatorPosition.value = Math.max(
        PILL_INSET,
        Math.min(targetX, maxDrag),
      );
    })
    .onEnd((e) => {
      isDragging.value = withSpring(0, SPRING_CONFIG);
      if (!tabWidth) return;
      const clampedX = Math.max(0, Math.min(e.x, barWidth - 1));
      const targetIndex = Math.floor(clampedX / tabWidth);
      navigateToIndex(targetIndex);
    });

  const animatedPillStyle = useAnimatedStyle(() => {
    const stretchY = interpolate(isDragging.value, [0, 1], [1, 1.08]);
    const stretchW = interpolate(isDragging.value, [0, 1], [0, 8]);

    return {
      width: pillWidth + stretchW,
      transform: [
        { translateX: indicatorPosition.value - stretchW / 2 },
        { scaleY: stretchY },
      ],
    };
  });

  // All hooks done — safe to conditionally render
  if (width > height) return null;

  return (
    <View style={[styles.shadowWrap, { bottom: Math.max(insets.bottom + 10, NAVBAR_BOTTOM_OFFSET) }]}>
      <GestureDetector gesture={panGesture}>
        <View
          style={styles.container}
          onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
        >
          {barWidth > 0 && (
            <Animated.View style={[styles.slidingPill, animatedPillStyle]} />
          )}

          {routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const label = options.tabBarLabel ?? options.title ?? route.name;
            const isFocused = state.index === index;

            return (
              <TabButton
                key={route.key}
                routeName={route.name}
                label={label}
                isFocused={isFocused}
                index={index}
                indicatorPosition={indicatorPosition}
                tabWidth={tabWidth}
                routes_length={routes.length}
                pillExtra={PILL_EXTRA}
                onPress={() => navigateToIndex(index)}
              />
            );
          })}
        </View>
      </GestureDetector>
    </View>
  );
};

export default MyNavBar;

const styles = StyleSheet.create({
  shadowWrap: {
    position: "absolute",
    left: 12,
    right: 12,
    // shadow for iOS
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.40,
    shadowRadius: 24,
    // elevation for Android
    elevation: 20,
  },
  container: {
    height: NAVBAR_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.large,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
  },
  tabItem: {
    flex: 1,
    height: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
    gap: 4,
  },
  iconContainer: {
    width: 22,
    height: 22,
  },
  iconLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  labelWrap: {
    overflow: "hidden",
  },
  label: {
    color: theme.colors.primary,
    fontWeight: "700",
    fontSize: 12.5,
    letterSpacing: 0.2,
  },
  slidingPill: {
    position: "absolute",
    backgroundColor: theme.colors.white,
    top: PILL_INSET,
    bottom: PILL_INSET,
    borderRadius: theme.borderRadius.large - PILL_INSET,
    left: 0,
    zIndex: 1,
  },
});
