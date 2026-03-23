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
const DOT_HEIGHT = 12;
const DOT_ACTIVE_WIDTH = 32;
const DOT_IDLE_WIDTH = 12;

function ProgressDot({ active }) {
  const animWidth = useSharedValue(active ? DOT_ACTIVE_WIDTH : DOT_IDLE_WIDTH);
  const animBg = useSharedValue(active ? theme.colors.textPrimary : theme.colors.surfaceMuted);

  useEffect(() => {
    animWidth.value = withTiming(active ? DOT_ACTIVE_WIDTH : DOT_IDLE_WIDTH, {
      duration: 200,
    });
  }, [active]);

  const animatedStyle = useAnimatedStyle(() => ({
    width: animWidth.value,
    backgroundColor: active ? theme.colors.textPrimary : theme.colors.surfaceMuted,
  }));

  return <Animated.View style={[styles.progressDot, animatedStyle]} />;
}

export default function OnboardingSlide({
  currentIndex = 0,
  totalSlides = DEFAULT_TOTAL_SLIDES,
  cardTint = theme.colors.primary,
  lottieSource,
  title,
  description,
  buttonLabel = "CONTINUE",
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

      <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
        {/* Header */}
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
              activeOpacity={0.8}
            >
              <Text style={styles.skipText}>SKIP</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.skipPlaceholder} />
          )}
        </Animated.View>

        {/* Hero Illustration */}
        <View style={styles.illustrationContainer}>
          {lottieSource && (
            <Animated.View entering={FadeIn.delay(100).duration(400)} style={[styles.lottieBox, { backgroundColor: cardTint }]}>
              <LottieView
                source={lottieSource}
                autoPlay
                loop
                style={styles.heroLottie}
              />
            </Animated.View>
          )}
        </View>

        {/* Content & Controls */}
        <Animated.View
          entering={FadeInUp.delay(150).duration(400)}
          style={styles.bottomContent}
        >
          <View style={styles.textContainer}>
            <Text style={styles.heroTitle}>{title.toUpperCase()}</Text>
            <Text style={styles.heroDescription}>{description.toUpperCase()}</Text>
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
            <Text style={styles.primaryButtonText}>{buttonLabel.toUpperCase()}</Text>
          </TouchableOpacity>

          {footerHint && (
            <Animated.Text
              entering={FadeIn.delay(200).duration(300)}
              style={styles.footerHint}
            >
              {footerHint.toUpperCase()}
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
    backgroundColor: theme.colors.background,
  },
  safeArea: {
    flex: 1,
    justifyContent: "space-between",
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
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  brandText: {
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 1.5,
    color: theme.colors.textPrimary,
  },
  skipButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  skipText: {
    fontSize: 12,
    fontWeight: "900",
    color: theme.colors.textPrimary,
  },
  skipPlaceholder: {
    width: 60,
  },
  illustrationContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  lottieBox: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 24,
    borderWidth: 4,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  heroLottie: {
    width: "80%",
    height: "80%",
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
    lineHeight: 36,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    textAlign: "center",
    letterSpacing: -1,
    marginBottom: 12,
  },
  heroDescription: {
    fontSize: 14,
    lineHeight: 22,
    color: theme.colors.textSecondary,
    textAlign: "center",
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  progressRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    marginBottom: 32,
  },
  progressDot: {
    height: DOT_HEIGHT,
    borderRadius: DOT_HEIGHT / 2,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  primaryButton: {
    width: "100%",
    borderRadius: 16,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    borderWidth: 3,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 6,
  },
  primaryButtonText: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 1,
  },
  footerHint: {
    marginTop: 16,
    textAlign: "center",
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
});