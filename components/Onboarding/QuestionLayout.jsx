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
  nextLabel = "CONTINUE",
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
          <ChevronLeft size={24} color={theme.colors.textPrimary} strokeWidth={3} />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.stepLabel}>STEP {step} OF {totalSteps}</Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>
        </View>

        <View style={styles.headerLogoWrap}>
          <Image
            source={require("../../assets/appLogo.png")}
            style={styles.headerLogo}
            resizeMode="cover"
          />
        </View>
      </Animated.View>

      {lottieSource ? (
        <Animated.View entering={FadeInDown.delay(40).duration(420)} style={[styles.heroCard, { backgroundColor: lottieBg }]}> 
          <LottieView source={lottieSource} autoPlay loop style={styles.heroLottie} />
        </Animated.View>
      ) : null}

      <Animated.View entering={FadeInDown.delay(120).duration(420)} style={styles.questionBlock}>
        <Text style={styles.question}>{question.toUpperCase()}</Text>
        {hint ? <Text style={styles.hint}>{hint.toUpperCase()}</Text> : null}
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
            {nextLabel.toUpperCase()}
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
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 16,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
  },
  headerCenter: {
    flex: 1,
    gap: 8,
  },
  stepLabel: {
    fontSize: 12,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 1,
  },
  progressTrack: {
    height: 12,
    borderRadius: 6,
    backgroundColor: theme.colors.surfaceMuted,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  progressFill: {
    height: "100%",
    backgroundColor: theme.colors.textPrimary,
    borderRightWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  headerLogoWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
    overflow: 'hidden',
  },
  headerLogo: {
    width: "100%",
    height: "100%",
  },
  heroCard: {
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 20,
    height: 220,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 3,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 8,
  },
  heroLottie: {
    width: width * 0.8,
    height: width * 0.8,
  },
  questionBlock: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  question: {
    fontSize: 24,
    lineHeight: 28,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  hint: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "800",
    color: theme.colors.textSecondary,
    letterSpacing: 0.5,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    flexGrow: 1,
    justifyContent: "center",
  },
  optionsCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 6,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
  },
  nextButton: {
    borderRadius: 14,
    backgroundColor: theme.colors.primary,
    paddingVertical: 16,
    alignItems: "center",
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
  },
  nextButtonDisabled: {
    backgroundColor: theme.colors.surfaceMuted,
  },
  nextButtonText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 1,
  },
  nextButtonTextDisabled: {
    color: theme.colors.textSecondary,
  },
});
