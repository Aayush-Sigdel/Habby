import React, { useCallback, useEffect, useState, useMemo } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions, Text } from "react-native";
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
import { House, Timer, ListChecks, Target } from "lucide-react-native";
import { useAppContext } from "../../contexts/AppContext";
import { haptics } from "../../utils/haptics";

export const NAVBAR_HEIGHT = 60;
export const NAVBAR_BOTTOM_OFFSET = 16;
export const NAVBAR_TOTAL_SPACE = NAVBAR_HEIGHT + NAVBAR_BOTTOM_OFFSET + 16;

const PILL_INSET = 8;
const SPRING_CONFIG = { damping: 20, stiffness: 140, mass: 1 };
const BOUNCE_SPRING = { damping: 12, stiffness: 180, mass: 0.8 };

const getIcon = (routeName) => {
  switch (routeName) {
    case "focus":
      return Timer;
    case "habits":
      return Target;
    case "tasks":
      return ListChecks;
    default:
      return House;
  }
};

const getLabel = (routeName) => {
  switch (routeName) {
    case "focus":
      return "FOCUS";
    case "habits":
      return "HABITS";
    case "tasks":
      return "TASKS";
    default:
      return "HOME";
  }
};

const TabButton = ({
  routeName,
  isFocused,
  onPress,
  indicatorPosition,
  tabWidth,
  index,
  routes_length,
  pillExtra,
  theme,
}) => {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const bounce = useSharedValue(1);
  const wiggle = useSharedValue(0);

  const progress = useDerivedValue(() => {
    if (tabWidth === 0) return isFocused ? 1 : 0;
    const pw = tabWidth + pillExtra;
    const tabCenter = index * tabWidth + tabWidth / 2;
    const barW = tabWidth * routes_length;
    
    // Calculate where this tab's pill would be if it were the active one
    const thisTargetX = Math.max(PILL_INSET, Math.min(tabCenter - pw / 2, barW - pw - PILL_INSET));
    const distanceX = Math.abs(indicatorPosition.value - thisTargetX);
    
    // When distance is 0, progress is 1 (fully active)
    return interpolate(distanceX, [0, tabWidth / 2], [1, 0], Extrapolation.CLAMP);
  });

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
        withTiming(0.8, { duration: 60, easing: Easing.out(Easing.quad) }),
        withSpring(1, BOUNCE_SPRING),
      );
      wiggle.value = withSequence(
        withTiming(-8, { duration: 70, easing: Easing.out(Easing.quad) }),
        withTiming(8, { duration: 70, easing: Easing.inOut(Easing.quad) }),
        withTiming(-4, { duration: 60, easing: Easing.inOut(Easing.quad) }),
        withSpring(0, { damping: 12, stiffness: 200 }),
      );
    }
  }, [isFocused]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [0, -1]) },
      { scale: bounce.value * interpolate(progress.value, [0, 1], [1, 1.05]) },
      { rotate: `${wiggle.value}deg` },
    ],
  }));

  const labelWrapStyle = useAnimatedStyle(() => ({
    maxWidth: interpolate(progress.value, [0, 1], [0, 80]),
    opacity: interpolate(progress.value, [0, 0.6, 1], [0, 0, 1]),
    marginLeft: interpolate(progress.value, [0, 1], [0, 6]),
  }));

  const activeIconStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const inactiveIconStyle = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
  }));

  const IconComponent = getIcon(routeName);
  const label = getLabel(routeName);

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
                size={18}
                color={theme.colors.surface}
                strokeWidth={3}
              />
            </Animated.View>
            <Animated.View style={[styles.iconLayer, inactiveIconStyle]}>
              <IconComponent
                size={18}
                color={theme.colors.textPrimary}
                strokeWidth={2.5}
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

const MyNavBar = ({ state, descriptors, navigation }) => {
  const { theme } = useAppContext();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [barWidth, setBarWidth] = useState(0);
  const indicatorPosition = useSharedValue(0);
  const isDragging = useSharedValue(0);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const routes = state.routes;
  const tabWidth = barWidth > 0 ? barWidth / routes.length : 0;
  const PILL_EXTRA = 8; // Slightly more compact
  const basePillWidth = tabWidth > 0 ? tabWidth + PILL_EXTRA : 0;

  const triggerHaptic = useCallback(() => {
    haptics.soft();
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
      haptics.selection();
      isDragging.value = withTiming(1, { duration: 150 });
    })
    .onUpdate((e) => {
      if (!tabWidth) return;
      const stretchW = interpolate(isDragging.value, [0, 1], [0, 10]);
      const currentPillWidth = basePillWidth + stretchW;
      
      const maxDrag = barWidth - currentPillWidth - PILL_INSET;
      const targetX = e.x - currentPillWidth / 2;
      
      indicatorPosition.value = Math.max(
        PILL_INSET + stretchW / 2,
        Math.min(targetX + stretchW / 2, maxDrag + stretchW / 2),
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
    const stretchY = interpolate(isDragging.value, [0, 1], [1, 1.05]);
    const stretchW = interpolate(isDragging.value, [0, 1], [0, 10]);

    return {
      width: basePillWidth + stretchW,
      transform: [
        { translateX: indicatorPosition.value - stretchW / 2 },
        { scaleY: stretchY },
      ],
    };
  });

  if (width > height) return null;

  return (
    <View style={[styles.shadowWrap, { bottom: Math.max(insets.bottom + 8, NAVBAR_BOTTOM_OFFSET) }]}>
      <GestureDetector gesture={panGesture}>
        <View
          style={styles.container}
          onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
        >
          {barWidth > 0 && (
            <Animated.View style={[styles.slidingPill, animatedPillStyle]} />
          )}

          {routes.map((route, index) => {
            const isFocused = state.index === index;
            return (
              <TabButton
                key={route.key}
                routeName={route.name}
                isFocused={isFocused}
                index={index}
                indicatorPosition={indicatorPosition}
                tabWidth={tabWidth}
                routes_length={routes.length}
                pillExtra={PILL_EXTRA}
                onPress={() => navigateToIndex(index)}
                theme={theme}
              />
            );
          })}
        </View>
      </GestureDetector>
    </View>
  );
};

export default MyNavBar;

const createStyles = (theme) => StyleSheet.create({
  shadowWrap: {
    position: "absolute",
    left: 20,
    right: 20,
    zIndex: 9999,
  },
  container: {
    height: NAVBAR_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 6,
    shadowColor: theme.colors.textPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
  tabItem: {
    flex: 1,
    height: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  iconContainer: {
    width: 18,
    height: 18,
  },
  iconLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelWrap: {
    overflow: "hidden",
  },
  label: {
    color: theme.colors.surface,
    fontWeight: "900",
    fontSize: 10,
    letterSpacing: 0.8,
  },
  slidingPill: {
    position: "absolute",
    backgroundColor: theme.colors.textPrimary,
    top: PILL_INSET,
    bottom: PILL_INSET,
    borderRadius: 14,
    left: 0,
    zIndex: 1,
  },
});