import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  ScrollView,
  Image,
} from "react-native";
import Animated, { FadeIn, FadeInDown, FadeInUp } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronLeft } from "lucide-react-native";
import { useRouter } from "expo-router";
import LottieView from "lottie-react-native";
import theme from "../../constants/theme";
import { haptics } from "../../utils/haptics";

const { width } = Dimensions.get("window");
const TOTAL_STEPS = 3;

export default function QuestionLayout({
  step,
  totalSteps = TOTAL_STEPS,
  question,
  hint,
  lottieSource,
  lottieBg = theme.colors.primaryBg,
  children,
  onNext,
  nextDisabled = false,
  nextLabel = "Continue",
}) {
  const router = useRouter();
  const progress = (step || 1) / totalSteps;

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <Animated.View entering={FadeIn.duration(360)} style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            haptics.soft();
            router.back();
          }}
          activeOpacity={0.75}
        >
          <ChevronLeft size={20} color={theme.colors.secondary} strokeWidth={2.6} />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.stepLabel}>Step {step} of {totalSteps}</Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>
        </View>

        <Image
          source={require("../../assets/appLogo.png")}
          style={styles.headerLogo}
          resizeMode="cover"
        />
      </Animated.View>

      {lottieSource ? (
        <Animated.View entering={FadeInDown.delay(40).duration(420)} style={[styles.heroCard, { backgroundColor: lottieBg }]}> 
          <LottieView source={lottieSource} autoPlay loop style={styles.heroLottie} />
        </Animated.View>
      ) : null}

      <Animated.View entering={FadeInDown.delay(120).duration(420)} style={styles.questionBlock}>
        <Text style={styles.question}>{question}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </Animated.View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Animated.View entering={FadeInDown.delay(180).duration(420)} style={styles.optionsCard}>
          {children}
        </Animated.View>
      </ScrollView>

      <Animated.View entering={FadeInUp.delay(230).duration(420)} style={styles.footer}>
        <TouchableOpacity
          style={[styles.nextButton, nextDisabled && styles.nextButtonDisabled]}
          onPress={() => {
            if (nextDisabled) return;
            haptics.medium();
            onNext?.();
          }}
          disabled={nextDisabled}
          activeOpacity={0.85}
        >
          <Text style={[styles.nextButtonText, nextDisabled && styles.nextButtonTextDisabled]}>
            {nextLabel}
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
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 12,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  headerCenter: {
    flex: 1,
    gap: 6,
  },
  stepLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: theme.colors.textSecondary,
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: theme.colors.surfaceMuted,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: theme.colors.secondary,
  },
  headerLogo: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  heroCard: {
    marginHorizontal: 18,
    marginTop: 14,
    borderRadius: 24,
    height: 200,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  heroLottie: {
    width: width * 0.8,
    height: width * 0.8,
  },
  questionBlock: {
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 12,
  },
  question: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    letterSpacing: -0.8,
  },
  hint: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 20,
    color: theme.colors.textSecondary,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  optionsCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 24,
    padding: 14,
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 3,
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 20,
  },
  nextButton: {
    borderRadius: 999,
    backgroundColor: theme.colors.secondary,
    paddingVertical: 16,
    alignItems: "center",
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 5,
  },
  nextButtonDisabled: {
    backgroundColor: theme.colors.surfaceMuted,
    shadowOpacity: 0,
    elevation: 0,
  },
  nextButtonText: {
    color: theme.colors.textInverse,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  nextButtonTextDisabled: {
    color: theme.colors.textSecondary,
  },
});
