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
  FadeInDown,
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  FadeIn,
} from "react-native-reanimated";
import LottieView from "lottie-react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const { width, height } = Dimensions.get("window");
const TOTAL_SLIDES = 3;

const DOT_ACTIVE_WIDTH = 28;
const DOT_INACTIVE_WIDTH = 8;
const DOT_HEIGHT = 8;

function AnimatedDot({ active }) {
  const animWidth = useSharedValue(active ? DOT_ACTIVE_WIDTH : DOT_INACTIVE_WIDTH);
  const animOpacity = useSharedValue(active ? 1 : 0.35);

  useEffect(() => {
    animWidth.value = withSpring(active ? DOT_ACTIVE_WIDTH : DOT_INACTIVE_WIDTH, {
      damping: 18,
      stiffness: 200,
    });
    animOpacity.value = withSpring(active ? 1 : 0.35);
  }, [active]);

  const dotStyle = useAnimatedStyle(() => ({
    width: animWidth.value,
    opacity: animOpacity.value,
  }));

  return (
    <Animated.View style={[styles.dot, { backgroundColor: "#364F6B" }, dotStyle]} />
  );
}

/**
 * Reusable onboarding slide.
 *
 * Props
 * ─────
 * currentIndex    0-based index of this slide
 * cardBg          top-half background colour
 * lottieSource    require('./path.json') – Lottie animation file
 * title           heading text
 * description     body text
 * buttonLabel     CTA text
 * onPress         CTA handler
 * onSkip          Skip handler
 */
export default function OnboardingSlide({
  currentIndex,
  cardBg = "#DDEFFF",
  lottieSource,
  imageSource,
  title,
  description,
  buttonLabel = "NEXT",
  onPress,
  onSkip,
}) {
  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <StatusBar barStyle="dark-content" backgroundColor={cardBg} />

      {/* ── Top illustration area ── */}
      <Animated.View
        entering={FadeIn.duration(600)}
        style={[styles.illustrationArea, { backgroundColor: cardBg }]}
      >
        {currentIndex < TOTAL_SLIDES - 1 && (
          <TouchableOpacity style={styles.skipBtn} onPress={onSkip} activeOpacity={0.7}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        )}

        {lottieSource ? (
          <LottieView
            source={lottieSource}
            autoPlay
            loop
            style={styles.lottie}
          />
        ) : imageSource ? (
          <Image
            source={imageSource}
            style={styles.image}
            resizeMode="contain"
          />
        ) : null}
      </Animated.View>

      {/* ── Bottom content area ── */}
      <View style={styles.contentArea}>

        <Animated.View entering={FadeIn.delay(200).duration(500)} style={styles.dotsRow}>
          {Array.from({ length: TOTAL_SLIDES }).map((_, i) => (
            <AnimatedDot key={i} active={i === currentIndex} />
          ))}
        </Animated.View>

        <Animated.Text
          entering={FadeInDown.delay(250).duration(500).springify()}
          style={styles.title}
        >
          {title}
        </Animated.Text>

        <Animated.Text
          entering={FadeInDown.delay(350).duration(500).springify()}
          style={styles.description}
        >
          {description}
        </Animated.Text>

        <View style={{ flex: 1 }} />

        <Animated.View
          entering={FadeInUp.delay(400).duration(500).springify()}
          style={styles.buttonWrapper}
        >
          <TouchableOpacity style={styles.button} onPress={onPress} activeOpacity={0.85}>
            <Text style={styles.buttonLabel}>{buttonLabel}</Text>
          </TouchableOpacity>
        </Animated.View>

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  /* illustration */
  illustrationArea: {
    width: "100%",
    height: height * 0.52,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  lottie: {
    width: width * 0.82,
    height: width * 0.82,
  },
  image: {
    width: width * 0.78,
    height: width * 0.78,
  },

  /* skip */
  skipBtn: {
    position: "absolute",
    top: 16,
    right: 22,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.08)",
  },
  skipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#444",
    letterSpacing: 0.3,
  },

  /* content */
  contentArea: {
    flex: 1,
    alignItems: "center",
    paddingTop: 28,
    paddingHorizontal: 32,
    paddingBottom: 24,
  },

  /* dots */
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 28,
  },
  dot: {
    height: DOT_HEIGHT,
    borderRadius: DOT_HEIGHT / 2,
  },

  /* text */
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#111111",
    textAlign: "center",
    marginBottom: 14,
    letterSpacing: -0.4,
    lineHeight: 32,
  },
  description: {
    fontSize: 14.5,
    color: "#666666",
    textAlign: "center",
    lineHeight: 24,
    letterSpacing: 0.1,
    maxWidth: 300,
  },

  /* button */
  buttonWrapper: {
    width: "100%",
    alignItems: "center",
  },
  button: {
    backgroundColor: "#F7C8E0",
    paddingVertical: 17,
    borderRadius: 50,
    width: "80%",
    alignItems: "center",
    shadowColor: "#e87cad",
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  buttonLabel: {
    color: "#2C2C2C",
    fontWeight: "800",
    fontSize: 13,
    letterSpacing: 1.5,
  },
});

