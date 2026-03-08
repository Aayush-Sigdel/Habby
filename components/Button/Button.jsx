import React from "react";
import { Pressable, Text, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
  interpolateColor,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import theme from "../../constants/theme";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const AnimatedButton = ({
  title,
  icon,
  onPress,
  variant = "primary", // 'primary' | 'iconOnly' | 'ghost'
  style,
  textStyle,
  bgColor,        // optional: resting bg color (overrides default cyan)
  pressedBgColor, // optional: pressed bg color (overrides default darkBlue)
}) => {
  // Shared values for the animation engine
  const scale = useSharedValue(1);
  const isPressed = useSharedValue(0);
  const iconRotation = useSharedValue(0);

  // Snappy, highly responsive spring physics
  const springConfig = { damping: 15, stiffness: 400, mass: 0.5 };

  const handlePressIn = () => {
    // A solid, satisfying thud when the button is pushed down
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    scale.value = withSpring(0.96, springConfig);
    isPressed.value = withTiming(1, { duration: 100 });

    if (icon) {
      iconRotation.value = withSequence(
        withTiming(-12, { duration: 40 }),
        withSpring(0, { damping: 8, stiffness: 250 }),
      );
    }
  };

  const handlePressOut = () => {
    // A lighter click when the button is released (the mechanical "snap back")
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    scale.value = withSpring(1, springConfig);
    isPressed.value = withTiming(0, { duration: 150 });
  };

  const animatedContainerStyle = useAnimatedStyle(() => {
    // Smoothly transition the background color so it looks like it's taking a shadow
    const from = bgColor ?? theme.colors.primary;
    const to = pressedBgColor ?? theme.colors.secondary;
    const backgroundColor = interpolateColor(
      isPressed.value,
      [0, 1],
      [from, to],
    );

    return {
      transform: [{ scale: scale.value }],
      ...(variant === "primary" && { backgroundColor }),
    };
  });

  // THE MISSING PIECE! Controls the icon wobble
  const animatedIconStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${iconRotation.value}deg` }],
  }));

  return (
    <AnimatedPressable
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={onPress}
      style={[
        styles.baseButton,
        variant === "primary" && styles.primaryButton,
        variant === "iconOnly" && styles.iconOnlyButton,
        animatedContainerStyle,
        style,
      ]}
    >
      {icon && <Animated.View style={animatedIconStyle}>{icon}</Animated.View>}

      {title && (
        <Text
          style={[
            styles.baseText,
            variant === "primary" && styles.primaryText,
            textStyle,
          ]}
        >
          {title}
        </Text>
      )}
    </AnimatedPressable>
  );
};

export default AnimatedButton;

const styles = StyleSheet.create({
  baseButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  primaryButton: {
    width: "100%",
    paddingVertical: 18,
    borderRadius: 20,
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5,
  },
  iconOnlyButton: {
    padding: 12,
  },
  baseText: {
    fontWeight: "bold",
  },
  primaryText: {
    color: theme.colors.white,
    fontSize: 18,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 1.5,
  },
});
