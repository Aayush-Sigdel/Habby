import React, { useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  PanResponder,
} from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
} from "react-native-reanimated";
import LottieView from "lottie-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { ChevronLeft, RefreshCcw, ShieldCheck } from "lucide-react-native";
import theme from "../../constants/theme";
import { haptics } from "../../utils/haptics";
import { useAppContext } from "../../contexts/AppContext";

const CONTRACT_POINTS = [
  "I will show up daily.",
  "I will protect time for growth.",
  "I will restart after missed days.",
  "I will choose progress over pressure.",
];

const CROWN_LOTTIE_HEIGHT = 28;

const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

const pointsToPath = (points) => {
  if (!points.length) return "";

  if (points.length === 1) {
    const point = points[0];
    return `M ${point.x} ${point.y} L ${point.x + 0.1} ${point.y + 0.1}`;
  }

  return points.reduce((path, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    return `${path} L ${point.x} ${point.y}`;
  }, "");
};

export default function ContractScreen() {
  const router = useRouter();
  const { setHomePreferences } = useAppContext();
  const currentPointsRef = useRef([]);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [strokes, setStrokes] = useState([]);
  const [currentStroke, setCurrentStroke] = useState("");

  const hasSignature = strokes.length > 0 || currentStroke.length > 0;

  const appendPoint = (x, y) => {
    if (!canvasSize.width || !canvasSize.height) return;

    const point = {
      x: clamp(x, 0, canvasSize.width),
      y: clamp(y, 0, canvasSize.height),
    };

    currentPointsRef.current = [...currentPointsRef.current, point];
    setCurrentStroke(pointsToPath(currentPointsRef.current));
  };

  const finalizeStroke = () => {
    if (!currentPointsRef.current.length) return;
    const path = pointsToPath(currentPointsRef.current);
    setStrokes((prev) => [...prev, path]);
    currentPointsRef.current = [];
    setCurrentStroke("");
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (event) => {
          const { locationX, locationY } = event.nativeEvent;
          currentPointsRef.current = [];
          appendPoint(locationX, locationY);
        },
        onPanResponderMove: (event) => {
          const { locationX, locationY } = event.nativeEvent;
          appendPoint(locationX, locationY);
        },
        onPanResponderRelease: finalizeStroke,
        onPanResponderTerminate: finalizeStroke,
      }),
    [canvasSize.width, canvasSize.height],
  );

  const handleClear = () => {
    haptics.soft();
    currentPointsRef.current = [];
    setCurrentStroke("");
    setStrokes([]);
  };

  const handleContinue = () => {
    if (!hasSignature) return;
    haptics.medium();
    setHomePreferences((prev) => ({ ...prev, onboardingCompleted: true }));
    router.push("/(onboarding)/paywall");
  };

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <Animated.View entering={FadeIn.duration(320)} style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            haptics.soft();
            router.back();
          }}
          activeOpacity={0.75}
        >
          <ChevronLeft
            size={20}
            color={theme.colors.secondary}
            strokeWidth={2.5}
          />
        </TouchableOpacity>

        <View style={styles.headerCopy}>
          <Text style={styles.stepLabel}>FINAL STEP</Text>
          <Text style={styles.headerTitle}>MAKE IT OFFICIAL</Text>
        </View>

        <Image
          source={require("../../assets/appLogo.png")}
          style={styles.headerLogo}
          resizeMode="cover"
        />
      </Animated.View>

      <View style={styles.contentWrapper}>
        <Animated.View
          entering={FadeInDown.delay(60).duration(380)}
          style={styles.heroCard}
        >
          <View style={styles.heroTopRow}>
            <View style={styles.heroBadge}>
              <ShieldCheck
                size={18}
                color={theme.colors.textPrimary}
                strokeWidth={3}
              />
              <Text style={styles.heroBadgeText}>FORGE COMMITMENT</Text>
            </View>
          </View>

          <Text style={styles.contractTitle}>YOUR COMMITMENT</Text>

          <View style={styles.pointList}>
            {CONTRACT_POINTS.map((point) => (
              <View key={point} style={styles.pointRow}>
                <View style={styles.pointDot} />
                <Text style={styles.pointText}>{point.toUpperCase()}</Text>
              </View>
            ))}
          </View>
        </Animated.View>

        <Animated.View
          entering={FadeInUp.delay(120).duration(380)}
          style={styles.signatureCard}
        >
          <View style={styles.signatureHeader}>
            <View>
              <Text style={styles.signatureTitle}>SIGNATURE</Text>
              <Text style={styles.signatureHint}>SIGN BELOW.</Text>
            </View>

            <TouchableOpacity
              style={styles.clearButton}
              onPress={handleClear}
              activeOpacity={0.8}
            >
              <RefreshCcw
                size={16}
                color={theme.colors.textPrimary}
                strokeWidth={3}
              />
              <Text style={styles.clearButtonText}>CLEAR</Text>
            </TouchableOpacity>
          </View>

          <View
            style={styles.canvasWrap}
            onLayout={(event) => {
              const { width, height } = event.nativeEvent.layout;
              setCanvasSize({ width, height });
            }}
            {...panResponder.panHandlers}
          >
            <Svg width="100%" height="100%" style={styles.canvasSvg}>
              {strokes.map((stroke, index) => (
                <Path
                  key={`${stroke}-${index}`}
                  d={stroke}
                  stroke={theme.colors.textPrimary}
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              ))}
              {currentStroke ? (
                <Path
                  d={currentStroke}
                  stroke={theme.colors.textPrimary}
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              ) : null}
            </Svg>

            {!hasSignature ? (
              <Text style={styles.canvasPlaceholder}>SIGN HERE</Text>
            ) : null}
          </View>

          <Text style={styles.canvasFooter}>SIGN TO CONFIRM.</Text>
        </Animated.View>
      </View>

      <Animated.View
        entering={FadeInUp.delay(180).duration(380)}
        style={styles.footer}
      >
        <TouchableOpacity
          style={[
            styles.continueButton,
            !hasSignature && styles.continueButtonDisabled,
          ]}
          onPress={handleContinue}
          activeOpacity={0.86}
          disabled={!hasSignature}
        >
          <Text
            style={[
              styles.continueButtonText,
              !hasSignature && styles.continueButtonTextDisabled,
            ]}
          >
            CONTINUE
          </Text>
        </TouchableOpacity>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background,
    justifyContent: "space-between",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  headerCopy: {
    flex: 1,
  },
  stepLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  headerTitle: {
    marginTop: 2,
    fontSize: 16,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  headerLogo: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  contentWrapper: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 12,
    justifyContent: "space-between",
  },
  heroCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: theme.colors.primary,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  heroBadgeText: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  contractTitle: {
    marginTop: 12,
    fontSize: 18,
    lineHeight: 22,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  pointList: {
    marginTop: 10,
    gap: 8,
  },
  pointRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  pointDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.textPrimary,
    marginTop: 6,
  },
  pointText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "800",
    color: theme.colors.textPrimary,
  },
  signatureCard: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    justifyContent: "space-between",
  },
  signatureHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  signatureTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  signatureHint: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: "800",
    color: theme.colors.textSecondary,
  },
  clearButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 3,
  },
  clearButtonText: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textPrimary,
  },
  canvasWrap: {
    flex: 1,
    marginVertical: 12,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    backgroundColor: theme.colors.surfaceMuted,
    overflow: "hidden",
    justifyContent: "center",
    minHeight: 120,
  },
  canvasSvg: {
    flex: 1,
  },
  canvasPlaceholder: {
    position: "absolute",
    alignSelf: "center",
    color: theme.colors.textSecondary,
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 1,
  },
  canvasFooter: {
    marginTop: 6,
    fontSize: 10,
    fontWeight: "800",
    color: theme.colors.textSecondary,
    textAlign: "center",
    letterSpacing: 0.5,
  },
  footer: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    paddingTop: 12,
  },
  continueButton: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 14,
    backgroundColor: theme.colors.primary,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
  },
  continueButtonDisabled: {
    backgroundColor: theme.colors.surfaceMuted,
    borderBottomWidth: 2.5,
    transform: [{ translateY: 2.5 }],
  },
  continueButtonText: {
    fontSize: 14,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 1,
    color: theme.colors.textPrimary,
  },
  continueButtonTextDisabled: {
    color: theme.colors.textSecondary,
  },
});
