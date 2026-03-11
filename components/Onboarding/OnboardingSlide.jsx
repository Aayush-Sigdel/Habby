import React, { useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  StatusBar,
  Image,
} from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import LottieView from "lottie-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import theme from "../../constants/theme";
import { haptics } from "../../utils/haptics";

const { width } = Dimensions.get("window");
const DEFAULT_TOTAL_SLIDES = 3;
const DOT_HEIGHT = 6;
const DOT_ACTIVE_WIDTH = 24;
const DOT_IDLE_WIDTH = 8;

// Extracted Progress Dot for cleaner code
function ProgressDot({ active }) {
  const animWidth = useSharedValue(active ? DOT_ACTIVE_WIDTH : DOT_IDLE_WIDTH);
  const animOpacity = useSharedValue(active ? 1 : 0.3);

  useEffect(() => {
    // Using withTiming instead of withSpring for a snappier, less bouncy feel
    animWidth.value = withTiming(active ? DOT_ACTIVE_WIDTH : DOT_IDLE_WIDTH, {
      duration: 250,
    });
    animOpacity.value = withTiming(active ? 1 : 0.3, { duration: 250 });
  }, [active]);

  const animatedStyle = useAnimatedStyle(() => ({
    width: animWidth.value,
    opacity: animOpacity.value,
  }));

  return <Animated.View style={[styles.progressDot, animatedStyle]} />;
}

export default function OnboardingSlide({
  currentIndex = 0,
  totalSlides = DEFAULT_TOTAL_SLIDES,
  cardTint = theme.colors.primary || "#3182CE", // Fallback color
  lottieSource,
  title,
  description,
  buttonLabel = "Continue",
  onPress,
  onSkip,
  footerHint,
}) {
  return (
    <View style={styles.root}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor="transparent"
        translucent
      />

      {/* 1. Ambient Background Glows */}
      <View style={[styles.ambientGlowTop, { backgroundColor: cardTint }]} />
      <View style={styles.ambientGlowBottom} />

      <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
        {/* 2. Global Header Area */}
        <Animated.View
          entering={FadeInDown.duration(400)}
          style={styles.header}
        >
          <View style={styles.brandChip}>
            <Image
              source={require("../../assets/appLogo.png")}
              style={styles.brandIcon}
              resizeMode="cover"
            />
            <Text style={styles.brandText}>FORGE</Text>
          </View>

          {currentIndex < totalSlides - 1 ? (
            <TouchableOpacity
              onPress={() => {
                haptics.soft();
                onSkip?.();
              }}
              style={styles.skipButton}
              activeOpacity={0.6}
            >
              <Text style={styles.skipText}>Skip</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.skipPlaceholder} />
          )}
        </Animated.View>

        {/* 3. Hero Illustration Area */}
        <View style={styles.illustrationContainer}>
          {lottieSource && (
            <Animated.View entering={FadeIn.delay(100).duration(400)}>
              <LottieView
                source={lottieSource}
                autoPlay
                loop
                style={styles.heroLottie}
              />
            </Animated.View>
          )}
        </View>

        {/* 4. Content & Controls Area */}
        <Animated.View
          entering={FadeInUp.delay(150).duration(400)}
          style={styles.bottomContent}
        >
          <View style={styles.textContainer}>
            <Text style={styles.heroTitle}>{title}</Text>
            <Text style={styles.heroDescription}>{description}</Text>
          </View>

          <View style={styles.progressRow}>
            {Array.from({ length: totalSlides }).map((_, index) => (
              <ProgressDot key={index} active={index === currentIndex} />
            ))}
          </View>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => {
              haptics.medium();
              onPress?.();
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.primaryButtonText}>{buttonLabel}</Text>
          </TouchableOpacity>

          {footerHint && (
            <Animated.Text
              entering={FadeIn.delay(200).duration(300)}
              style={styles.footerHint}
            >
              {footerHint}
            </Animated.Text>
          )}
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background || "#FFFFFF",
  },
  safeArea: {
    flex: 1,
    justifyContent: "space-between",
  },
  ambientGlowTop: {
    position: "absolute",
    top: -50,
    right: -50,
    width: width * 0.8,
    height: width * 0.8,
    borderRadius: width * 0.4,
    opacity: 0.08, // Kept very subtle
    filter: [{ blur: 60 }], // If supported in your RN version, otherwise rely on opacity
  },
  ambientGlowBottom: {
    position: "absolute",
    bottom: -50,
    left: -50,
    width: width * 0.7,
    height: width * 0.7,
    borderRadius: width * 0.35,
    backgroundColor: theme.colors.secondary || "#FF4B63",
    opacity: 0.05,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  brandChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  brandIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
  },
  brandText: {
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 1.5,
    color: theme.colors.text || "#1E293B",
  },
  skipButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: theme.colors.surfaceMuted || "#F1F5F9",
  },
  skipText: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.textSecondary || "#64748B",
  },
  skipPlaceholder: {
    width: 60,
  },
  illustrationContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  heroLottie: {
    width: width * 0.85, // Made significantly larger so it feels like a true hero image
    height: width * 0.85,
  },
  bottomContent: {
    paddingHorizontal: 32,
    paddingBottom: 24,
  },
  textContainer: {
    alignItems: "center",
    marginBottom: 32,
  },
  heroTitle: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: "900",
    color: theme.colors.text || "#1E293B",
    textAlign: "center",
    letterSpacing: -0.5,
    marginBottom: 12,
  },
  heroDescription: {
    fontSize: 15,
    lineHeight: 24,
    color: theme.colors.textSecondary || "#64748B",
    textAlign: "center",
    maxWidth: "90%",
  },
  progressRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    marginBottom: 24,
  },
  progressDot: {
    height: DOT_HEIGHT,
    borderRadius: DOT_HEIGHT / 2,
    backgroundColor: theme.colors.secondary || "#FF4B63",
  },
  primaryButton: {
    width: "100%",
    borderRadius: 16,
    backgroundColor: theme.colors.secondary || "#FF4B63",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    shadowColor: theme.colors.secondary || "#FF4B63",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  footerHint: {
    marginTop: 16,
    textAlign: "center",
    color: theme.colors.textSecondary || "#94A3B8",
    fontSize: 13,
    fontWeight: "500",
  },
});
